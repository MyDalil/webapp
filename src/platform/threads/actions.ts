import 'server-only'
import type { ActionContext, ActionDef } from '@/platform/actions/types'
import { ActionError } from '@/platform/actions'
import { payload } from '@/platform/http'
import { confirmRef, confirmUrl, signCallback } from '@/platform/telegram/callback'
import { MIRROR_LABEL, mirrorToOwner } from '@/platform/telegram/notify'
import { closeThread, currentThread, getThread, listThreads, record, resumeThread, stepLine, type Thread } from './store'

/**
 * Continuité multi-canal (4 déc. 2026) : les mêmes outils pour Telegram, WhatsApp et toute IA branchée au MCP équipe.
 * Lecture et reprise du fil : aucune écriture métier (un fil n’est qu’un journal de travail du compte).
 * Confirmation : l’IA ne publie jamais ; elle obtient un lien signé que l’humain (patron ou admin) ouvre et confirme.
 */
const staffOf = (ctx: ActionContext) => {
  if (ctx.principal.kind !== 'staff') throw new ActionError('forbidden', 'Réservé à l’équipe DALIL.')
  return ctx.principal
}
const publisher = (ctx: ActionContext) => ctx.principal.kind === 'staff' && (ctx.principal.role === 'patron' || ctx.principal.role === 'admin')

/**
 * Chacun ses discussions (7 déc. 2026, Rad) : reprendre ou terminer = son propre fil seulement.
 * Lire le fil d’un autre compte : patron ou admin (supervision), sans jamais le reprendre ni le clore.
 */
async function own(ctx: ActionContext, id: number, mode: 'lire' | 'agir' = 'lire'): Promise<Thread> {
  const me = staffOf(ctx)
  const t = await getThread(await payload(), id)
  if (!t) throw new ActionError('not_found', `Fil n° ${id} introuvable.`)
  if (t.user !== me.userId && (mode === 'agir' || !publisher(ctx))) throw new ActionError('forbidden', 'Ce fil appartient à un autre compte : chacun reprend et termine ses propres discussions.')
  return t
}

const view = (t: Thread, steps = 12) => ({
  id: t.id,
  sujet: t.title ?? '—',
  etat: t.status === 'open' ? 'en cours' : 'terminé',
  commenceSur: t.originChannel ?? null,
  dernierCanal: t.lastChannel ?? null,
  misAJour: t.updatedAt ?? null,
  etapes: (t.steps ?? []).slice(-steps).map(stepLine),
  conversation: (t.memory ?? []).slice(-10).map((m) => `[${m.channel}] ${m.role === 'user' ? 'Équipe' : m.role === 'assistant' ? 'DALIL' : 'Outil'} : ${m.text}`),
  enAttente: (t.pending ?? []).map((p) => ({ libelle: p.label, lien: p.link, ref: p.ref })),
})

const ID = { type: 'object', properties: { id: { type: 'integer', minimum: 1, description: 'Numéro du fil (voir mes_travaux_en_cours).' } }, required: ['id'] }

/** Actions confirmables par lien : publier (p, garde « fiche modifiée depuis ») ou confirmation d’administration (x). */
const LINKABLE = ['publier_fiche', 'envoyer_reponse_signalement', 'envoyer_newsletter', 'publier_canal', 'restaurer', 'restaurer_corbeille', 'activer_abonnement', 'refuser_abonnement', 'valider_paiement', 'valider_savoir_faire', 'retirer_savoir_faire']

export const threadActions: ActionDef[] = [
  {
    name: 'mes_travaux_en_cours',
    title: 'Mes travaux en cours',
    description: 'Liste les fils de travail du compte connecté, quel que soit le canal où ils ont commencé (Telegram, WhatsApp, Claude, ChatGPT, Gemini…) : sujet, état, dernières étapes et confirmations en attente. À appeler en début de conversation pour reprendre là où l’équipe s’est arrêtée.',
    module: 'platform',
    access: 'staff',
    readOnly: true,
    input: { type: 'object', properties: {} },
    run: async (_i: unknown, ctx) => {
      const me = staffOf(ctx)
      const list = await listThreads(await payload(), me.userId, 10)
      return { total: list.length, fils: list.map((t) => ({ ...view(t, 3), conversation: undefined })) }
    },
  },
  {
    name: 'voir_travail',
    title: 'Voir un fil de travail',
    description: 'Détail d’un fil de travail : étapes (actions, brouillons, confirmations) avec leur canal, derniers échanges et liens de confirmation en attente.',
    module: 'platform',
    access: 'staff',
    readOnly: true,
    input: ID,
    run: async (i: { id: number }, ctx) => view(await own(ctx, i.id), 30),
  },
  {
    name: 'reprendre_travail',
    title: 'Reprendre un fil de travail',
    description: 'Reprend un fil de travail sur le canal actuel : il devient le fil actif du compte, les actions suivantes s’y enregistrent. Renvoie le contexte complet pour continuer sans rien redemander.',
    module: 'platform',
    access: 'staff',
    readOnly: true,
    input: ID,
    run: async (i: { id: number }, ctx) => {
      await own(ctx, i.id, 'agir')
      const t = await resumeThread(await payload(), i.id, ctx.channel)
      if (!t) throw new ActionError('not_found', `Fil n° ${i.id} introuvable.`)
      return { summary: `Fil n° ${t.id} repris sur ${ctx.channel} : ${t.title ?? '—'}`, ...view(t, 30) }
    },
  },
  {
    name: 'noter_au_fil',
    title: 'Noter l’échange dans le fil',
    description: 'IA branchée par MCP (Claude, ChatGPT, Gemini…) : après chaque échange utile avec l’équipe, résume en style télégraphique (demande → fait → en attente), 500 caractères au plus, chiffres et noms gardés. Le résumé entre dans le fil de travail du compte (repris par Telegram, WhatsApp, /admin et toute autre IA) et s’affiche dans la conversation Telegram du compte, sur tous ses appareils. Ne publie rien.',
    module: 'platform',
    access: 'staff',
    readOnly: true,
    input: {
      type: 'object',
      required: ['resume'],
      properties: {
        resume: { type: 'string', maxLength: 500, description: 'Style télégraphique : demande → fait → en attente. Chiffres, noms, liens gardés ; rien d’autre.' },
        ia: { type: 'string', maxLength: 40, description: 'Nom de l’IA (Claude, ChatGPT, Gemini…).' },
      },
    },
    run: async (i: { resume: string; ia?: string }, ctx) => {
      const me = staffOf(ctx)
      const text = i.resume.trim()
      if (!text) throw new ActionError('invalid_input', 'Résumé vide.')
      const who = (i.ia ?? '').replace(/[^\p{L}\p{N} .\-]/gu, '').trim().slice(0, 40)
      const p = await payload()
      const t = await currentThread(p, me.userId, ctx.channel, text.slice(0, 80))
      const line = `${who ? `${who} : ` : ''}${text}`
      await record(p, t, { channel: ctx.channel, title: text.slice(0, 80), memo: { role: 'assistant', text: line, channel: ctx.channel }, step: { kind: 'reponse', channel: ctx.channel, text: line } })
      const copie = await mirrorToOwner(p, me.userId, [{ text: `${MIRROR_LABEL[ctx.channel] ?? ctx.channel} · ${line}` }])
      return { summary: `Échange noté dans le fil n° ${t.id}${copie ? ' et recopié sur Telegram' : ''}.`, fil: t.id }
    },
  },
  {
    name: 'terminer_travail',
    title: 'Terminer un fil de travail',
    description: 'Clôt un fil de travail (par défaut le fil actif). La conversation suivante repart d’un fil neuf, sans mémoire de celle-ci.',
    module: 'platform',
    access: 'staff',
    readOnly: true,
    input: { type: 'object', properties: { id: { type: 'integer', minimum: 1 } } },
    run: async (i: { id?: number }, ctx) => {
      const me = staffOf(ctx)
      const p = await payload()
      const t = i.id ? await own(ctx, i.id, 'agir') : await currentThread(p, me.userId, ctx.channel)
      await closeThread(p, t.id)
      return { summary: `Fil n° ${t.id} terminé. La prochaine conversation repart de zéro.` }
    },
  },
  {
    name: 'lien_de_confirmation',
    title: 'Lien de confirmation signé',
    description: 'Prépare un lien de confirmation signé pour une action que seul un humain valide (publier une fiche, envoyer la réponse d’un signalement, newsletter, canal, restauration, abonnement, paiement). L’IA ne publie jamais : elle donne ce lien ; un compte patron ou admin connecté à /admin l’ouvre et clique « Confirmer ». Usage unique, 7 jours, refusé si la fiche a changé entre-temps.',
    module: 'platform',
    access: 'staff',
    readOnly: true,
    input: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: LINKABLE, description: 'Action à confirmer.' },
        collection: { type: 'string', maxLength: 40, description: 'Pour publier_fiche : places, practitioners, providers, classifieds, procedures, representations.' },
        id: { type: 'integer', minimum: 1, description: 'Numéro du document (fiche, signalement, newsletter…).' },
      },
      required: ['action', 'id'],
    },
    run: async (i: { action: string; collection?: string; id: number }, ctx) => {
      const me = staffOf(ctx)
      const publish = i.action === 'publier_fiche'
      if (publish && !(i.collection && /^[a-z]+$/.test(i.collection))) throw new ActionError('invalid_input', 'Collection attendue pour publier_fiche (ex. places).')
      const ref = publish ? `${i.collection}-${i.id}` : confirmRef(i.action, { id: i.id, collection: i.collection })
      if (!ref) throw new ActionError('invalid_input', 'Action non confirmable par lien.')
      const link = confirmUrl(publish ? 'p' : 'x', ref)
      if (!link || !signCallback(publish ? 'p' : 'x', ref)) throw new ActionError('failed', 'Liens désactivés : REMOTE_SIGNING_SECRET manquant.')
      const p = await payload()
      const t = await currentThread(p, me.userId, ctx.channel)
      await record(p, t, { channel: ctx.channel, step: { kind: 'confirmation', channel: ctx.channel, text: `Lien de confirmation : ${i.action} ${ref}`, ref, link }, pending: [{ label: `${i.action} ${ref}`, link, ref }] }).catch(() => null)
      return { summary: `Lien de confirmation prêt (${i.action} ${ref}).`, lien: link, validite: '7 jours, usage unique', reserve: 'Compte patron ou admin connecté à /admin.' }
    },
  },
]
