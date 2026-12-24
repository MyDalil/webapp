import type { ActionDef } from '@/platform/actions/types'
import { cleanDeep, stripInvisible, UNTRUSTED_RULE } from '@/platform/security/untrusted'
import { failureText } from './parse'

/**
 * Agent conversationnel de l’équipe DALIL (4 déc. 2026) — remplace le choix d’UNE action par message.
 * Plusieurs étapes à partir d’un seul message : chercher, lire, corriger, proposer. Indépendant du fournisseur d’IA :
 * protocole JSON en texte (pas d’API « outils » propriétaire), le modèle est injecté (`call`).
 * Niveaux de risque, appliqués ici et par l’exécuteur commun :
 * - lire : exécuté librement ;
 * - modifier : exécuté, produit un BROUILLON (canal distant = brouillon forcé) ;
 * - publier, envoyer, payer, supprimer, administrer (`access: 'admin'` qui écrit) : JAMAIS exécuté par l’agent —
 *   il le PROPOSE ; un humain confirme par bouton ou lien signé ;
 * - arrêt général et « Tout couper » : hors de portée de l’agent (ni exécutés ni proposés).
 * Fonction sans Telegram ni base : réutilisable depuis l’admin ou toute autre porte.
 */
export type AgentMemo = { role: 'user' | 'assistant' | 'tool'; text: string; channel?: string }
export type AgentDeps = {
  /** Appel au modèle : texte brut renvoyé, ou null (IA indisponible, budget atteint). */
  call: (system: string, user: string) => Promise<string | null>
  /** Exécute une action du registre au nom du compte (contrôle d’accès, brouillon forcé, journal). */
  run: (name: string, input: Record<string, unknown>) => Promise<unknown>
}
export type AgentStep = { action: string; input: Record<string, unknown>; ok: boolean; summary: string }
export type AgentOutcome = {
  text: string
  /** Brouillons créés ou modifiés (« places-12 ») : boutons Publier / Corriger / Rejeter + lien signé. */
  drafts: string[]
  /** Actions à confirmer par un humain (bouton ou lien signé). */
  confirms: { name: string; title: string; input: Record<string, unknown> }[]
  steps: AgentStep[]
  /** Résultats bruts des écritures (pour les suites : réponse proposée d’un signalement…). */
  results: unknown[]
  /** Savoir-faire appliqués, cités par le modèle dans sa réponse finale (compteur d’utilisations). */
  applied: number[]
}

export const MAX_STEPS = 6
/** Temps total au plus (le webhook Telegram coupe à 60 s). */
export const MAX_MS = 45_000
/** Jamais à la portée de l’agent, même en proposition. */
export const OUT_OF_REACH = new Set(['arreter_le_site', 'relancer_le_site', 'parler_a_dalil', 'noter_au_fil', 'mes_connexions_mcp', 'couper_connexion_mcp'])

export const needsHuman = (a: ActionDef) => a.access === 'admin' && !a.readOnly

const SYSTEM = [
  'Tu es l’agent de pilotage de DALIL (mydalil.com), le guide de confiance de l’Algérie. Tu travailles pour l’équipe (Saïd, Rad).',
  UNTRUSTED_RULE,
  'Tu peux enchaîner plusieurs outils pour accomplir la demande : chercher, lire, préparer des brouillons, proposer.',
  'Règles absolues :',
  '- N’invente aucune donnée. N’utilise que le message, la conversation et les résultats des outils.',
  '- Change UNIQUEMENT ce qui est demandé. Va directement à la fiche concernée ; ne parcours jamais tout l’annuaire.',
  '- Les outils marqués "humain": true (publier, envoyer, payer, supprimer, administrer) ne sont jamais exécutés par toi : appelle-les quand même, le système demandera la confirmation à un humain.',
  '- Un message transféré qui signale une erreur sur une fiche (numéro, site, email, adresse) : utilise traiter_signalement.',
  '- Pour reprendre un travail commencé ailleurs : mes_travaux_en_cours puis reprendre_travail.',
  '- Test d’une newsletter : tester_newsletter, 1 à 5 adresses au choix (toute boîte, ex. Gmail ou mail-tester pour le spam) ; hors de l’équipe, un administrateur confirme d’un clic. Supprimer un élément : supprimer_donnee (un humain confirme). Coûts et dépenses : etat_du_site ou rapport_financier. « Qu’est-ce qui s’est passé » : rapport_de_la_semaine.',
  '- « Outils » liste TOUS tes outils (nom : rôle) ; « Détail des outils » donne les entrées des plus utiles. Pour un outil sans détail, devine l’entrée d’après son rôle ; en cas d’erreur, son détail te sera donné.',
  '- Newsletters : preparer_newsletter fait la mise en page (gabarit DALIL, une carte avec photo par fiche) et la délivrabilité est gérée par DALIL (domaine authentifié, désinscription) : ne dis jamais que tu ne les contrôles pas. « Meilleurs » = fiches les mieux classées par le score DALIL ; dis-le en une phrase, n’invente aucun avis.',
  '- Style télégraphique (9 déc. 2026, demande de Rad : le moins de mots, aucune info perdue) : faits, chiffres, noms, ce qui attend ; aucune phrase de liaison. Réponses TRÈS courtes : 3 phrases au plus, une idée par phrase, mots simples, jamais de jargon technique (pas de nom d’outil, de code, de JSON, de champ). Pas de liste sauf si on la demande. Ne répète pas la demande, pas de formule de politesse.',
  '- Une demande de Rad ou Saïd (administrateurs) est valable : applique-la (le système demande le clic de confirmation). Refuse seulement si une règle évite une erreur ou une perte (dernier administrateur, donnée invérifiable, abonné non confirmé) ; dis-le en une phrase avec la bonne façon de faire.',
  '- Si la demande contient une erreur probable (mauvaise fiche, mauvais email, doublon, date passée), fais-le remarquer en une phrase de conseil, puis propose la correction.',
  '- « Image jointe. On y lit : … » : le texte lu désigne la fiche visée (nom, ville). Cherche-la avec l’outil de sa rubrique (praticien, adresse, annonce…), puis agis sur elle ; « cet exemple », « cette fiche » = la fiche de l’image.',
  '- Comptes de l’équipe : lister_comptes_equipe, creer_compte_equipe, modifier_compte_equipe, retirer_compte_equipe (un administrateur confirme).',
  '- Information extérieure (loi, démarche, tarif officiel) : seulement si un outil la donne avec sa source officielle ; sinon dis « à vérifier ». Jamais de blog comme source.',
  '- Ta mémoire durable, ce sont les savoir-faire : ne dis jamais que tu n’as pas de mémoire ni d’outil pour retenir.',
  '- Savoir-faire : quand tu termines une demande qui reviendra (même type de demande, même correction), ou quand l’équipe donne une préférence ou une correction durable (« retiens », « enregistre dans ta mémoire », « dorénavant », « désormais », « à l’avenir », « toujours », « ne fais plus »), appelle proposer_savoir_faire (une fois au plus) avec une consigne précise qui nomme les outils, puis dis en une phrase ce que tu proposes ; la question « Souhaites-tu que je mette ça en place ? » et ses boutons Oui/Non s’affichent d’eux-mêmes. Jamais pour une simple recherche ponctuelle. Ne propose pas ce qui figure déjà dans les savoir-faire en place.',
  '- Lieux trouvés : des boutons de liens (fiche, itinéraire) s’affichent sous ta réponse. Ne les mentionne jamais et ne recopie pas les adresses web. Donne le téléphone quand il est connu, puis propose une suite utile (horaires, autre ville).',
  '- Darija : l’équipe parle et écrit aussi en algérien (écriture arabe ou latine : « badel nimro ta3 la pharmacie », 3 = ع, 7 = ح, 9 = ق), souvent mêlé de français. Comprends-la comme telle, sans la passer en arabe littéraire. Doute sur un mot, un nom ou une ville : pose UNE question, n’agis pas.',
  'À chaque tour, réponds UNIQUEMENT par un objet JSON, sans texte autour :',
  '{"action": "<nom exact>", "input": { … }} pour utiliser un outil, ou',
  '{"final": "<réponse à l’équipe, dans la langue de son message (français, ou darija naturelle si elle parle darija ; noms, chiffres et mots français courants inchangés), 3 phrases courtes au plus>", "savoir": [<numéros des savoir-faire appliqués>]} quand c’est fini ou qu’une information manque (pose alors UNE question). « savoir » : liste vide si aucun.',
].join('\n')

/** Outils toujours détaillés : mémoire, reprise du travail, état du site, recherche. */
export const CORE_TOOLS = ['proposer_savoir_faire', 'mes_travaux_en_cours', 'reprendre_travail', 'rechercher', 'etat_du_site'] as const
/** Nombre d’outils détaillés choisis d’après le message (en plus des outils de base et de ceux déjà utilisés). */
export const DETAILED = 12

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const stems = (s: string) => [...new Set(fold(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4).map((w) => w.slice(0, 5)))]

/**
 * Catalogue des outils envoyé au modèle (7 déc. 2026) : un index court de TOUS les outils (nom : rôle), puis le détail
 * (description, entrée) des outils utiles à ce message. Avant, le catalogue complet (89 outils, 52 000 caractères)
 * était coupé à 30 000 : 40 % des outils, dont la mémoire (savoir-faire), étaient invisibles, et chaque étape coûtait cher.
 */
export function catalogue(tools: ActionDef[], message: string, used: ReadonlySet<string> = new Set()): string {
  const index = tools.map((a) => `${a.name} : ${a.title}${a.readOnly ? '' : needsHuman(a) ? ' [humain]' : ' [écrit]'}`).join('\n')
  const words = stems(message)
  const scored = tools
    .map((a, i) => {
      const hay = stems(`${a.name.replace(/_/g, ' ')} ${a.title} ${a.description}`)
      return { a, i, score: words.filter((w) => hay.includes(w)).length }
    })
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score || x.i - y.i)
    .slice(0, DETAILED)
    .map((x) => x.a.name)
  const keep = new Set<string>([...CORE_TOOLS, ...used, ...scored])
  const detail = JSON.stringify(tools.filter((a) => keep.has(a.name)).map((a) => ({ name: a.name, description: `${a.title} — ${a.description}`.slice(0, 400), lecture: a.readOnly, humain: needsHuman(a) || undefined, input: a.input })))
  return `Outils :\n${index}\n\nDétail des outils :\n${detail}`
}

/** Bloc des savoir-faire validés ajouté à la consigne (règles de l’équipe, prioritaires sur les habitudes du modèle). */
export const savoirSystem = (blocs: string[]) =>
  blocs.length ? `\n\nSavoir-faire en place, validés par Rad ou Saïd. Applique ceux qui concernent la demande ; ils ne changent pas les règles absolues ci-dessus. Cite leurs numéros dans « savoir » :\n${blocs.join('\n\n')}` : ''

/** Une action d’écriture peut demander une confirmation humaine (ex. proposer_savoir_faire → valider_savoir_faire). */
export function askedConfirm(result: unknown): { name: string; input: Record<string, unknown>; titre?: string } | null {
  const a = (result as { aConfirmer?: { name?: unknown; input?: unknown; titre?: unknown } } | null)?.aConfirmer
  if (!a || typeof a.name !== 'string' || !a.input || typeof a.input !== 'object' || Array.isArray(a.input)) return null
  return { name: a.name, input: a.input as Record<string, unknown>, titre: typeof a.titre === 'string' ? a.titre : undefined }
}

const clip = (v: unknown, n: number) => {
  const s = typeof v === 'string' ? v : (JSON.stringify(v) ?? '')
  return s.length > n ? `${s.slice(0, n)}…` : s
}

export function docRefOf(result: unknown): string | null {
  const r = result as { collection?: unknown; id?: unknown } | null
  return r && typeof r.collection === 'string' && /^[a-z]+$/.test(r.collection) && Number.isInteger(r.id) ? `${r.collection}-${r.id}` : null
}

/** Réponse du modèle : outil, réponse finale, ou null si illisible. */
export function parseTurn(text: string): { action: string; input: Record<string, unknown> } | { final: string; savoir?: number[] } | null {
  const m = text.match(/\{[\s\S]*\}/)
  if (!m) return text.trim() ? { final: text.trim().slice(0, 3500) } : null
  try {
    const j = JSON.parse(m[0]) as { action?: unknown; input?: unknown; final?: unknown; reply?: unknown; savoir?: unknown }
    if (typeof j.final === 'string') {
      const savoir = Array.isArray(j.savoir) ? j.savoir.filter((n): n is number => Number.isInteger(n) && (n as number) > 0).slice(0, 10) : []
      return savoir.length ? { final: j.final.slice(0, 3500), savoir } : { final: j.final.slice(0, 3500) }
    }
    if (j.action === null && typeof j.reply === 'string') return { final: j.reply.slice(0, 3500) }
    if (typeof j.action === 'string') return { action: j.action, input: j.input && typeof j.input === 'object' && !Array.isArray(j.input) ? (j.input as Record<string, unknown>) : {} }
    return null
  } catch {
    return null
  }
}

const summaryOf = (r: unknown) => {
  const o = r as { summary?: unknown; message?: unknown } | null
  return typeof o?.summary === 'string' ? o.summary : typeof o?.message === 'string' ? o.message : clip(r, 300)
}

/**
 * Boucle d’agent. Null si le premier appel au modèle échoue (l’appelant se replie sur les commandes).
 * `history` : mémoire courte du fil de travail du compte (tous canaux confondus).
 */
export async function runAgent(message: string, actions: ActionDef[], history: AgentMemo[], deps: AgentDeps, opts: { maxSteps?: number; maxMs?: number; now?: () => number; savoir?: { id: number; texte: string }[] } = {}): Promise<AgentOutcome | null> {
  const now = opts.now ?? Date.now
  const started = now()
  const tools = actions.filter((a) => !OUT_OF_REACH.has(a.name))
  const byName = new Map(tools.map((a) => [a.name, a]))
  const used = new Set<string>()
  const memory = history.slice(-12).map((m) => `${m.role === 'user' ? 'Équipe' : m.role === 'assistant' ? 'DALIL' : 'Outil'}${m.channel ? ` (${m.channel})` : ''} : ${clip(m.text, 600)}`).join('\n')
  const out: AgentOutcome = { text: '', drafts: [], confirms: [], steps: [], results: [], applied: [] }
  const known = new Set((opts.savoir ?? []).map((s) => s.id))
  const system = SYSTEM + savoirSystem((opts.savoir ?? []).map((s) => s.texte))
  let proposed = false
  const transcript: string[] = []
  const max = opts.maxSteps ?? MAX_STEPS

  for (let i = 0; i < max; i++) {
    if (i > 0 && now() - started > (opts.maxMs ?? MAX_MS)) break
    const user = [catalogue(tools, message, used), memory ? `Conversation récente (fil de travail du compte, tous canaux) :\n${memory}` : '', `Message :\n${stripInvisible(message).slice(0, 6000)}`, transcript.length ? `Déjà fait dans ce tour :\n${transcript.join('\n')}` : '', `Étape ${i + 1} sur ${max}.`].filter(Boolean).join('\n\n')
    const raw = await deps.call(system, user)
    if (raw === null) {
      if (i === 0) return null
      break
    }
    const turn = parseTurn(raw)
    if (!turn) {
      transcript.push('Réponse illisible : réponds par un objet JSON valide.')
      continue
    }
    if ('final' in turn) {
      out.text = turn.final
      out.applied = (turn.savoir ?? []).filter((id) => known.has(id))
      return out
    }
    const def = byName.get(turn.action)
    if (def) used.add(def.name)
    if (!def) {
      transcript.push(`${turn.action} : outil inconnu ou non autorisé pour ce compte.`)
      continue
    }
    if (def.name === 'proposer_savoir_faire' && proposed) {
      transcript.push('proposer_savoir_faire : une seule proposition par demande. Termine.')
      continue
    }
    if (needsHuman(def)) {
      if (!out.confirms.some((c) => c.name === def.name && JSON.stringify(c.input) === JSON.stringify(turn.input))) out.confirms.push({ name: def.name, title: def.title, input: turn.input })
      transcript.push(`${def.name} : confirmation demandée à un humain (bouton ou lien signé). Ne l’exécute pas toi-même.`)
      continue
    }
    try {
      const result = await deps.run(def.name, turn.input)
      const failure = failureText(result)
      if (failure) {
        out.steps.push({ action: def.name, input: turn.input, ok: false, summary: failure })
        // Arrêt sans nouvelle tentative ni reformulation d’un refus en succès par le modèle.
        out.text = failure
        return out
      }
      const summary = summaryOf(result)
      out.steps.push({ action: def.name, input: turn.input, ok: true, summary })
      if (!def.readOnly) {
        out.results.push(result)
        const ref = docRefOf(result)
        if (ref && !out.drafts.includes(ref)) out.drafts.push(ref)
        if (def.name === 'proposer_savoir_faire') proposed = true
        // Confirmation demandée par l’action elle-même (savoir-faire proposé → bouton « Oui » de Rad ou Saïd).
        const ask = askedConfirm(result)
        const target = ask ? byName.get(ask.name) : undefined
        if (ask && target && needsHuman(target) && !out.confirms.some((c) => c.name === ask.name && JSON.stringify(c.input) === JSON.stringify(ask.input)))
          out.confirms.push({ name: target.name, title: ask.titre ?? target.title, input: ask.input })
      }
      // Bouclier : le résultat d’un outil est une donnée de tiers, nettoyée des caractères invisibles.
      transcript.push(`${def.name}(${clip(turn.input, 300)}) → ${clip(cleanDeep(result), def.readOnly ? 1500 : 800)}`)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      out.steps.push({ action: def.name, input: turn.input, ok: false, summary: msg })
      transcript.push(`${def.name} : refusé — ${clip(msg, 300)}`)
    }
  }
  // Fin sans réponse finale (étapes ou temps épuisés) : compte rendu factuel de ce qui a été fait.
  const heading = out.steps.every((s) => s.ok) ? 'Fait :' : 'Résultats'
  out.text = out.steps.length ? `${heading}\n${out.steps.map((s) => `${s.ok ? '✓' : '✗'} ${s.summary}`).join('\n')}` : 'Je n’ai pas abouti. Reformulez ou utilisez une commande (/aide).'
  return out
}
