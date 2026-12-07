import type { ActionDef } from '@/platform/actions/types'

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
  confirms: { name: string; title: string; input: Record<string, unknown>; required?: string[] }[]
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
export const OUT_OF_REACH = new Set(['arreter_le_site', 'relancer_le_site', 'parler_a_dalil', 'executer_operation'])

export const needsHuman = (a: ActionDef) => a.access === 'admin' && !a.readOnly

const SYSTEM = [
  'Tu es l’agent de pilotage de DALIL (mydalil.com), le guide de confiance de l’Algérie. Tu travailles pour l’équipe (Saïd, Rad).',
  'Saïd et Rad sont les propriétaires et administrateurs de DALIL : ils ont tous les droits sur l’entreprise, le site et l’application. Tu exécutes leurs demandes ; tu ne les refuses pas.',
  'Tu peux enchaîner plusieurs outils pour accomplir la demande : chercher, recenser, lire, modifier, supprimer, publier, envoyer.',
  'Règles absolues :',
  '- N’invente aucune donnée. N’utilise que le message, la conversation et les résultats des outils.',
  '- Change UNIQUEMENT ce qui est demandé. Une fiche précise : va directement à elle. Une demande d’ensemble (tous les praticiens, une spécialité, une ville, les fiches démo) : recenser_fiches, puis modifier_fiches ou supprimer_fiches avec la liste des numéros, en un seul appel.',
  '- Les outils marqués [humain] (publier, modifier en lot, supprimer, envoyer, payer, administrer) : appelle-les directement avec l’entrée complète. Le système affiche aussitôt un bouton « Confirmer » et un lien signé : la personne qui te parle (Saïd ou Rad) confirme elle-même d’un clic. Ne dis jamais qu’il faut attendre un administrateur, ni que tu ne peux pas : dis « Confirme d’un clic ci-dessous ».',
  '- Supprimer des adresses, praticiens ou prestataires (supprimer_fiches) les met en corbeille 30 jours (restaurer_corbeille) ; suspendre = rejeter_fiche. Fais ce qui est demandé : supprimer si on te dit supprimer.',
  '- Ne dis jamais « je ne peux pas » quand un outil existe. Si aucun outil ne couvre la demande, dis-le en une phrase et appelle proposer_developpement pour la faire coder.',
  '- Avant une écriture en lot, donne le nombre de fiches concernées dans ta réponse.',
  '- Un message transféré qui signale une erreur sur une fiche (numéro, site, email, adresse) : utilise traiter_signalement.',
  '- Pour reprendre un travail commencé ailleurs : mes_travaux_en_cours puis reprendre_travail.',
  '- Newsletters : preparer_newsletter fait la mise en page (gabarit DALIL, une carte avec photo par fiche) et la délivrabilité est gérée par DALIL (domaine authentifié, désinscription) : ne dis jamais que tu ne les contrôles pas. « Meilleurs » = fiches les mieux classées par le score DALIL ; dis-le en une phrase, n’invente aucun avis.',
  '- Savoir-faire : quand tu termines une demande qui reviendra (même type de demande, même correction), ou quand l’équipe donne une préférence ou une correction durable (« à l’avenir », « toujours », « ne fais plus »), appelle proposer_savoir_faire (une fois au plus) avec une consigne précise qui nomme les outils, puis dis en une phrase ce que tu proposes ; la question « Souhaites-tu que je mette ça en place ? » et ses boutons Oui/Non s’affichent d’eux-mêmes. Jamais pour une simple recherche ponctuelle. Ne propose pas ce qui figure déjà dans les savoir-faire en place.',
  '- Lieux trouvés : des boutons de liens (fiche, itinéraire) s’affichent sous ta réponse. Ne les mentionne jamais et ne recopie pas les adresses web. Donne le téléphone quand il est connu, puis propose une suite utile (horaires, autre ville).',
  'À chaque tour, réponds UNIQUEMENT par un objet JSON, sans texte autour :',
  '{"action": "<nom exact>", "input": { … }} pour utiliser un outil (* = champ obligatoire), ou',
  '{"final": "<réponse à l’équipe, en français, phrases courtes>", "savoir": [<numéros des savoir-faire appliqués>]} quand c’est fini ou qu’une information manque (pose alors UNE question). « savoir » : liste vide si aucun.',
].join('\n')

/** Taille du catalogue d’outils envoyé au modèle, au plus. */
export const MAX_CATALOGUE = 30_000

type Prop = { type?: string | string[]; enum?: unknown[]; items?: Prop; maxItems?: number }
const typeLabel = (p: Prop): string => {
  if (p.enum?.length) return p.enum.slice(0, 12).map(String).join('|')
  const t = Array.isArray(p.type) ? p.type.join('|') : (p.type ?? 'valeur')
  return t === 'array' ? `[${p.items ? typeLabel(p.items) : 'valeur'}]` : t === 'integer' ? 'entier' : t === 'string' ? 'texte' : t === 'boolean' ? 'oui/non' : t === 'object' ? 'objet' : t
}
const inputLine = (input: ActionDef['input']) => {
  const props = (input.properties ?? {}) as Record<string, Prop>
  const req = new Set((input.required ?? []) as string[])
  const parts = Object.entries(props).map(([k, v]) => `${k}${req.has(k) ? '*' : ''}: ${typeLabel(v)}`)
  return parts.length ? ` {${parts.join(', ')}}` : ''
}

/**
 * Catalogue compact des outils (une ligne par outil) : TOUS les outils y figurent. Trop long : les descriptions
 * raccourcissent, aucun outil n’est retiré (avant le 7 déc. 2026, une coupe à 30 000 caractères en masquait la moitié).
 */
export function catalogueOf(tools: ActionDef[], max = MAX_CATALOGUE): string {
  const line = (a: ActionDef, n: number) => {
    const d = `${a.title} — ${a.description}`
    return `- ${a.name}${a.readOnly ? ' [lecture]' : needsHuman(a) ? ' [humain]' : ''}${inputLine(a.input)} : ${d.length > n ? `${d.slice(0, n)}…` : d}`
  }
  for (const n of [320, 240, 180, 130, 90, 60, 0]) {
    const text = tools.map((a) => line(a, n)).join('\n')
    if (text.length <= max || n === 0) return text
  }
  return ''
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
export async function runAgent(message: string, actions: ActionDef[], history: AgentMemo[], deps: AgentDeps, opts: { maxSteps?: number; maxMs?: number; now?: () => number; savoir?: { id: number; texte: string }[]; who?: string } = {}): Promise<AgentOutcome | null> {
  const now = opts.now ?? Date.now
  const started = now()
  const tools = actions.filter((a) => !OUT_OF_REACH.has(a.name))
  const byName = new Map(tools.map((a) => [a.name, a]))
  const catalogue = catalogueOf(tools)
  const memory = history.slice(-12).map((m) => `${m.role === 'user' ? 'Équipe' : m.role === 'assistant' ? 'DALIL' : 'Outil'}${m.channel ? ` (${m.channel})` : ''} : ${clip(m.text, 600)}`).join('\n')
  const out: AgentOutcome = { text: '', drafts: [], confirms: [], steps: [], results: [], applied: [] }
  const known = new Set((opts.savoir ?? []).map((s) => s.id))
  const system = SYSTEM + (opts.who ? `\n\nTu parles à : ${opts.who}.` : '') + savoirSystem((opts.savoir ?? []).map((s) => s.texte))
  let proposed = false
  const transcript: string[] = []
  const max = opts.maxSteps ?? MAX_STEPS

  for (let i = 0; i < max; i++) {
    if (i > 0 && now() - started > (opts.maxMs ?? MAX_MS)) break
    const user = [`Outils :\n${catalogue}`, memory ? `Conversation récente (fil de travail du compte, tous canaux) :\n${memory}` : '', `Message :\n${message.slice(0, 6000)}`, transcript.length ? `Déjà fait dans ce tour :\n${transcript.join('\n')}` : '', `Étape ${i + 1} sur ${max}.`].filter(Boolean).join('\n\n')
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
    if (!def) {
      transcript.push(`${turn.action} : outil inconnu ou non autorisé pour ce compte.`)
      continue
    }
    if (def.name === 'proposer_savoir_faire' && proposed) {
      transcript.push('proposer_savoir_faire : une seule proposition par demande. Termine.')
      continue
    }
    if (needsHuman(def)) {
      if (!out.confirms.some((c) => c.name === def.name && JSON.stringify(c.input) === JSON.stringify(turn.input))) out.confirms.push({ name: def.name, title: def.title, input: turn.input, required: (def.input as { required?: string[] }).required ?? [] })
      transcript.push(`${def.name} : confirmation demandée à un humain (bouton ou lien signé). Ne l’exécute pas toi-même.`)
      continue
    }
    try {
      const result = await deps.run(def.name, turn.input)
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
          out.confirms.push({ name: target.name, title: ask.titre ?? target.title, input: ask.input, required: (target.input as { required?: string[] }).required ?? [] })
      }
      transcript.push(`${def.name}(${clip(turn.input, 300)}) → ${clip(result, def.readOnly ? 1500 : 800)}`)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      out.steps.push({ action: def.name, input: turn.input, ok: false, summary: msg })
      transcript.push(`${def.name} : refusé — ${clip(msg, 300)}`)
    }
  }
  // Fin sans réponse finale (étapes ou temps épuisés) : compte rendu factuel de ce qui a été fait.
  out.text = out.steps.length ? `Fait :\n${out.steps.map((s) => `${s.ok ? '✓' : '✗'} ${s.summary}`).join('\n')}` : 'Je n’ai pas abouti. Reformulez ou utilisez une commande (/aide).'
  return out
}
