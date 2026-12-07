import 'server-only'
import type { PayloadRequest } from 'payload'
import type { ActionContext, ActionDef, Lang, Principal } from '@/platform/actions/types'
import { ActionError, allowed, createRunner, siteContext, validateInput } from '@/platform/actions'
import { audit } from '@/platform/audit/audit'
import { actionId } from '@/platform/audit/uuidv7'
import { payload } from '@/platform/http'
import { notifyStaff } from '@/platform/telegram/notify'
import { opsActions } from '@/platform/ops/actions'
import { controlActions } from '@/platform/controls/actions'
import { metricsActions } from '@/platform/metrics/actions'
import { threadActions } from '@/platform/threads/actions'
import { dataActions } from '@/platform/data/actions'
import { savoirActions } from '@/platform/savoir/actions'
import { financeActions } from '@/platform/finance/actions'
import { devActions } from '@/platform/dev/actions'
import { taskActions } from '@/taches'
import { clearPending, currentThread, record, traceAction } from '@/platform/threads/store'
import { confirmationFor } from '@/platform/confirmations'
import { operationActions as makeOperationActions } from '@/platform/confirmations/actions'
import { confirmUrl } from '@/platform/telegram/callback'
import { annoncesActions } from '@/modules/annonces'
import { annuaireActions } from '@/modules/annuaire'
import { communicationActions, converse } from '@/modules/communication'
import { SITE } from '@/platform/mail'
import { contenusActions } from '@/modules/contenus'
import { paymentActions, prosActions } from '@/modules/pros'
import { rechercheActions } from '@/modules/recherche'
import { santeActions } from '@/modules/sante'
import { pilotageActions } from '@/modules/pilotage'
import { servicesActions } from '@/modules/services'

/** CONTRAT : registre de toutes les actions DALIL (site, MCP, Telegram, WhatsApp, admin, tâches). */
export function allActions(): ActionDef[] {
  const seen = new Set<string>()
  return [
    ...rechercheActions,
    ...annuaireActions,
    ...santeActions,
    ...servicesActions,
    ...annoncesActions,
    ...contenusActions,
    ...communicationActions,
    ...prosActions,
    ...paymentActions,
    ...metricsActions,
    ...opsActions,
    ...controlActions,
    ...threadActions,
    ...savoirActions,
    ...financeActions,
    ...devActions,
    ...pilotageActions,
    ...dataActions,
    ...taskActions,
    ...conversationActions,
    ...operationActions,
  ].filter((a) => {
    if (seen.has(a.name)) {
      console.error(`[registre] action en double ignorée : ${a.name} (${a.module})`)
      return false
    }
    seen.add(a.name)
    return true
  })
}

/**
 * Porte « même cerveau » (5 déc. 2026) : une IA (Claude, ChatGPT, Gemini, IA locale via MCP) peut confier une demande
 * à l’orchestrateur DALIL, avec le même fil de travail et les mêmes savoir-faire que Telegram et /admin.
 * Lecture seule pour l’exécuteur : les écritures faites par l’orchestrateur sont tracées une à une (brouillons forcés).
 */
const conversationActions: ActionDef<{ message: string }>[] = [
  {
    name: 'parler_a_dalil',
    title: 'Parler à DALIL',
    description: 'Équipe : confie une demande en langage naturel à l’orchestrateur DALIL (même cerveau, même fil de travail et mêmes savoir-faire que Telegram et /admin). DALIL choisit les outils, prépare des brouillons et renvoie les liens signés que Rad ou Saïd confirment. Utile pour une IA locale ou légère.',
    module: 'platform',
    access: 'staff',
    readOnly: true,
    input: { type: 'object', required: ['message'], properties: { message: { type: 'string', maxLength: 6000 } } },
    async run(input, ctx) {
      if (ctx.principal.kind !== 'staff') throw new Error('Réservé à l’équipe.')
      const messages = await converse(await payload(), ctx.principal, input.message, ctx.channel === 'admin' ? 'admin' : 'mcp', { actionsFor, runAction, newActionId }, SITE)
      if (!messages) return { summary: 'IA de DALIL indisponible pour le moment : utilisez directement les outils.' }
      return { summary: messages.map((m) => m.text).join('\n\n').slice(0, 4000), messages }
    },
  },
]

/** Opérations confirmées : toute action d’administration, entrée complète, un clic signé (platform/confirmations). */
const operationActions = makeOperationActions({ runAction: (n, i, c) => runAction(n, i, c), newActionId: () => newActionId() })

/** Actions autorisées pour ce compte. */
export function actionsFor(principal: Principal): ActionDef[] {
  return allActions().filter((a) => allowed(a.access, principal))
}

const run = createRunner({
  actions: allActions,
  notify: (text, opts) => notifyStaff(text, opts),
  async audit({ def, ctx, ok, summary, consumed }) {
    // Écriture réussie déjà tracée par Payload (la ligne de la fiche porte l’identifiant de l’action) : rien à ajouter.
    if (ok && consumed) return
    const user = ctx.principal.kind === 'staff' ? { collection: 'users', id: ctx.principal.userId, name: ctx.principal.name } : null
    const req = { user, context: { channel: ctx.channel, actionName: def.name } } as unknown as PayloadRequest
    await audit(await payload(), req, { action: def.name, summary: `${ok ? '' : 'échec : '}${def.title} — ${summary}`, actionId: consumed ? undefined : ctx.actionId })
  },
  // Continuité multi-canal : toute écriture d’un compte de l’équipe s’inscrit dans son fil de travail, quel que soit le canal.
  async trace({ def, ctx, ok, summary, result }) {
    if (ctx.principal.kind !== 'staff' || ctx.channel === 'site' || ctx.channel === 'cron') return
    const r = result as { collection?: unknown; id?: unknown } | null | undefined
    const docRef = r && typeof r.collection === 'string' && /^[a-z]+$/.test(r.collection) && Number.isInteger(r.id) ? `${r.collection}-${r.id}` : null
    const p = await payload()
    // Brouillon d’un rédacteur ou d’une IA : lien « Publier » en attente. Publication faite : l’attente est levée.
    const draft = def.access !== 'admin' ? docRef : null
    if (def.access === 'admin' && ok && docRef) await clearPending(p, ctx.principal.userId, docRef)
    await traceAction(p, ctx.principal.userId, ctx.channel, { title: def.title, summary, ok, ref: draft ?? docRef, link: draft ? confirmUrl('p', draft) : null })
  },
})

/** Exécute une action : contrôle d’accès, brouillon forcé selon le canal, journal d’audit, notification équipe. */
export async function runAction(name: string, input: unknown, ctx: ActionContext): Promise<unknown> {
  const def = allActions().find((a) => a.name === name)
  // IA par MCP (Claude, ChatGPT, Gemini) : une action d’administration non confirmée renvoie un lien signé à cliquer.
  if (def && ctx.channel === 'mcp' && def.access === 'admin' && !def.readOnly && !ctx.confirmed && def.name !== 'executer_operation' && ctx.principal.kind === 'staff' && allowed(def.access, ctx.principal)) {
    const v = validateInput(def.input, input)
    if (!v.ok) throw new ActionError('invalid_input', v.error)
    return askHuman(def, v.value as Record<string, unknown>, ctx)
  }
  return run(name, input, ctx)
}

const requiredOf = (def: ActionDef) => ((def.input as { required?: string[] }).required ?? [])

/** Opération préparée pour l’IA : lien signé (7 jours, usage unique) que Rad ou Saïd ouvrent et confirment. */
async function askHuman(def: ActionDef, input: Record<string, unknown>, ctx: ActionContext) {
  if (ctx.principal.kind !== 'staff') throw new ActionError('forbidden', 'Réservé à l’équipe DALIL.')
  const p = await payload()
  const c = await confirmationFor(p, { name: def.name, title: def.title, input, required: requiredOf(def), userId: ctx.principal.userId, channel: ctx.channel })
  if (!c.link || !c.data) throw new ActionError('failed', 'Liens désactivés : REMOTE_SIGNING_SECRET manquant.')
  const titre = c.operation?.titre ?? `${def.title} (${c.ref})`
  const t = await currentThread(p, ctx.principal.userId, ctx.channel).catch(() => null)
  if (t) await record(p, t, { channel: ctx.channel, step: { kind: 'confirmation', channel: ctx.channel, text: `À confirmer : ${titre}`, ref: c.ref, link: c.link }, pending: [{ label: titre, link: c.link, ref: c.ref }] }).catch(() => null)
  return { summary: `À confirmer d’un clic par Rad ou Saïd : ${titre}`, statut: 'a_confirmer', lien: c.link, reference: c.ref, validite: '7 jours, usage unique', consigne: 'Donnez ce lien : un compte patron ou admin connecté à /admin l’ouvre et clique « Confirmer ». Rien n’est fait avant.' }
}

export function newActionId(): string {
  return actionId()
}

/** Appel direct depuis une page du site (sans HTTP) : visiteur public, canal « site ». */
export async function callAsSite<O = unknown>(name: string, input: unknown, lang: Lang = 'fr'): Promise<O> {
  return (await runAction(name, input, siteContext(lang, newActionId()))) as O
}
