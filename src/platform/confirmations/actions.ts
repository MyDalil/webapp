import 'server-only'
import type { ActionContext, ActionDef } from '@/platform/actions/types'
import { ActionError } from '@/platform/actions'
import { payload } from '@/platform/http'
import { claimOperation, closeOperation } from './store'

type Deps = { runAction: (name: string, input: unknown, ctx: ActionContext) => Promise<unknown>; newActionId: () => string }

const summaryOf = (r: unknown) => {
  const o = r as { summary?: unknown; message?: unknown } | null
  return typeof o?.summary === 'string' ? o.summary : typeof o?.message === 'string' ? o.message : (JSON.stringify(r ?? null) ?? '').slice(0, 300)
}

/** Actions jamais exécutées par opération (boucle ou conversation). */
const NEVER = new Set(['executer_operation', 'parler_a_dalil'])

/**
 * Opérations confirmées (7 déc. 2026, demande de Rad) : toute action d’administration, avec son entrée complète
 * (champs, motif, liste de fiches), se confirme d’un clic signé de Rad ou Saïd. Le bouton ne porte que le numéro.
 * Le registre injecte son exécuteur (le socle n’importe aucun module).
 */
export function operationActions(deps: Deps): ActionDef[] {
  const executer: ActionDef<{ id: number }> = {
    name: 'executer_operation',
    title: 'Exécuter une opération confirmée',
    description: 'Administrateur, par clic signé seulement : exécute une opération préparée (action d’administration et son entrée complète). Usage unique, 7 jours.',
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', required: ['id'], properties: { id: { type: 'integer', minimum: 1 } } },
    async run(input, ctx) {
      if (!ctx.confirmed) throw new ActionError('forbidden', 'Opération à confirmer par un clic signé (bouton ou lien).')
      const p = await payload()
      const userId = ctx.principal.kind === 'staff' ? ctx.principal.userId : undefined
      const taken = await claimOperation(p, input.id)
      if (!taken.ok) throw new ActionError('invalid_input', taken.reason)
      const { op } = taken
      if (NEVER.has(op.action)) {
        await closeOperation(p, op.id, false, 'Action non exécutable par opération.', userId)
        throw new ActionError('forbidden', 'Action non exécutable par opération.')
      }
      try {
        const result = await deps.runAction(op.action, op.entree, { ...ctx, actionId: deps.newActionId(), confirmed: true })
        const summary = summaryOf(result)
        await closeOperation(p, op.id, true, summary, userId)
        const base = result && typeof result === 'object' && !Array.isArray(result) ? (result as Record<string, unknown>) : { resultat: result }
        return { ...base, summary: `Opération n° ${op.id} faite : ${summary}` }
      } catch (e) {
        await closeOperation(p, op.id, false, e instanceof Error ? e.message : String(e), userId).catch(() => null)
        throw e
      }
    },
  }
  return [executer]
}
