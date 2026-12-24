import { allowed, principalLabel } from './context'
import { closeReqContext, openReqContext } from './reqContext'
import { DRAFT_ONLY_CHANNELS, type ActionContext, type ActionDef } from './types'
import { validateInput } from './validate'

export type ActionErrorCode = 'not_found' | 'forbidden' | 'invalid_input' | 'failed'
export class ActionError extends Error {
  constructor(
    public code: ActionErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'ActionError'
  }
}

export const blocked = (result: unknown) =>
  typeof result === 'object' && result !== null && 'ok' in result && result.ok === false

export type ActionAudit = { def: ActionDef; ctx: ActionContext; ok: boolean; summary: string; consumed: boolean }

export type RunnerDeps = {
  actions: () => ActionDef[]
  /** `userId` : compte auteur ; il voit déjà l’action dans sa propre discussion, il n’en reçoit pas la notification. */
  notify: (text: string, opts: { actionId: string; userId?: number }) => Promise<void>
  audit: (entry: ActionAudit) => Promise<void>
  /** Facultatif : trace d’une écriture dans le fil de travail du compte (continuité multi-canal). Ne bloque jamais. */
  trace?: (entry: ActionAudit & { result?: unknown }) => Promise<void>
}

/**
 * God mode MCP (8 déc. 2026, décision de Rad) : un compte propriétaire (patron ou admin) connecté par MCP
 * donne lui-même l’ordre dans sa conversation ; l’ordre vaut validation humaine. Tout s’exécute directement,
 * publication comprise. La route MCP pose `confirmed: true` pour ces comptes seulement. Les actions critiques
 * (`CRITICAL_ACTIONS`) sont marquées destructives : le client IA affiche son bouton « Autoriser ».
 * Jamais pour l’orchestrateur (`agent`), Telegram, WhatsApp, les tâches ou un rédacteur.
 */
export function ownerGodMode(ctx: ActionContext): boolean {
  return ctx.channel === 'mcp' && ctx.confirmed === true && ctx.agent !== true && ctx.principal.kind === 'staff' && (ctx.principal.role === 'patron' || ctx.principal.role === 'admin')
}

/** Champs de publication retirés d’une écriture venue d’une IA, de Telegram, de WhatsApp ou d’un import. */
const PUBLISH_KEYS = ['_status', 'status', 'publier', 'publish', 'published']

const short = (v: unknown, n = 300) => {
  const s = typeof v === 'string' ? v : JSON.stringify(v) ?? ''
  return s.length > n ? `${s.slice(0, n)}…` : s
}

const summaryOf = (result: unknown) => {
  const r = result as { summary?: unknown; message?: unknown; url?: unknown } | null
  if (r && typeof r.summary === 'string') return r.summary
  if (r && typeof r.message === 'string') return r.message
  if (r && typeof r.url === 'string') return r.url
  return short(result, 200)
}

/**
 * Message à l’équipe après une écriture : court, sans code ni référence. Testé.
 * « ✅ Rad : Fiche supprimée : Dr Démo (praticien). » ; « ❌ Rad : Supprimer un élément — refusé : … »
 */
export function teamNotice(who: string, title: string, detail: string, ok: boolean): string {
  const name = who.replace(/\s*\([^)]*\)\s*$/, '')
  const clean = detail.replace(/\s+/g, ' ').trim()
  const text = ok ? (clean && !clean.startsWith('{') ? clean : title) : `${title} — refusé : ${clean}`
  return `${ok ? '✅' : '❌'} ${name} : ${text.length > 280 ? `${text.slice(0, 279)}…` : text}`
}

const safely = async (p: () => Promise<void>) => {
  try {
    await p()
  } catch (e) {
    console.error('[actions] notification ou journal impossible', e)
  }
}

/**
 * Exécuteur commun : action connue, accès selon le rôle, entrée validée, brouillon forcé selon le canal,
 * équipe prévenue avant et après une écriture, journal d’audit.
 */
export function createRunner(deps: RunnerDeps) {
  return async function runAction(name: string, input: unknown, ctx: ActionContext): Promise<unknown> {
    const def = deps.actions().find((a) => a.name === name)
    if (!def) throw new ActionError('not_found', `Action inconnue : ${name}.`)
    if (!allowed(def.access, ctx.principal)) throw new ActionError('forbidden', def.access === 'admin' ? 'Réservé à un administrateur (patron ou admin).' : 'Réservé à l’équipe DALIL.')
    const v = validateInput(def.input, input)
    if (!v.ok) throw new ActionError('invalid_input', v.error)
    const value = { ...v.value }
    const draftOnly = (DRAFT_ONLY_CHANNELS.includes(ctx.channel) && !ownerGodMode(ctx)) || ctx.agent === true
    if (draftOnly && !def.readOnly && def.access === 'admin' && !ctx.confirmed)
      throw new ActionError('forbidden', 'À confirmer : cliquez le bouton signé (Telegram, WhatsApp) ou faites-le dans /admin.')
    if (draftOnly && !def.readOnly) {
      // Publication à distance : seulement par un compte patron/admin identifié (le « clic humain »).
      if (def.access === 'admin' && !(ctx.principal.kind === 'staff' && (ctx.principal.role === 'patron' || ctx.principal.role === 'admin')))
        throw new ActionError('forbidden', 'Publication réservée à un administrateur.')
      if (def.access !== 'admin') for (const k of PUBLISH_KEYS) delete value[k]
    }
    if (def.readOnly) return def.run(value, ctx)

    const who = principalLabel(ctx.principal)
    const actorId = ctx.principal.kind === 'staff' ? ctx.principal.userId : undefined
    // Équipe prévenue une seule fois, après coup, en une phrase lisible (7 déc. 2026, demande de Rad).
    openReqContext(ctx, def.name)
    try {
      const result = await def.run(value, ctx)
      const { consumed } = closeReqContext(ctx.actionId)
      const ok = !blocked(result)
      const summary = summaryOf(result)
      // Un contrôle silencieux et un rejeu sont audités, sans doubler une alerte ou une trace Telegram.
      const replay = typeof result === 'object' && result !== null && 'rejoue' in result && result.rejoue === true
      const quiet = (def.name === 'suivre_livraisons_dev' && ok) || replay
      if (!quiet) await safely(() => deps.notify(teamNotice(who, def.title, summary, ok), { actionId: ctx.actionId, userId: actorId }))
      await safely(() => deps.audit({ def, ctx, ok, summary, consumed }))
      if (!quiet && deps.trace) await safely(() => deps.trace!({ def, ctx, ok, summary, consumed, result }))
      return result
    } catch (e) {
      const { consumed } = closeReqContext(ctx.actionId)
      const msg = e instanceof Error ? e.message : String(e)
      await safely(() => deps.notify(teamNotice(who, def.title, msg, false), { actionId: ctx.actionId, userId: actorId }))
      await safely(() => deps.audit({ def, ctx, ok: false, summary: msg, consumed }))
      if (deps.trace) await safely(() => deps.trace!({ def, ctx, ok: false, summary: msg, consumed }))
      if (e instanceof ActionError) throw e
      console.error('[actions] échec', def.name, e)
      throw new ActionError('failed', 'Erreur interne : action non effectuée. L’équipe est prévenue.')
    }
  }
}
