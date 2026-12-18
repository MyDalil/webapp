import type { TaskOutcome } from './run'

/**
 * Exécute des tâches l'une après l'autre (18 déc. 2026, résilience ; testé) :
 * - isolement : une tâche qui lève devient un échec, les suivantes tournent quand même ;
 * - reprise automatique : chaque échec est réessayé une fois après `retryDelayMs`.
 */
export async function runEach(names: readonly string[], run: (name: string) => Promise<TaskOutcome> | null, opts: { retryDelayMs?: number } = {}) {
  const out: Record<string, TaskOutcome> = {}
  const once = async (n: string) => {
    try {
      const p = run(n)
      if (p) out[n] = await p
    } catch (e) {
      out[n] = { status: 'failed', error: (e instanceof Error ? e.message : String(e)).slice(0, 300) }
    }
  }
  for (const n of names) await once(n)
  const reprises = Object.entries(out).filter(([, o]) => o.status === 'failed').map(([k]) => k)
  if (reprises.length) {
    if (opts.retryDelayMs) await new Promise((r) => setTimeout(r, opts.retryDelayMs))
    for (const n of reprises) await once(n)
  }
  const echecs = Object.entries(out).filter(([, o]) => o.status === 'failed').map(([k]) => k)
  return { ok: echecs.length === 0, echecs, reprises, taches: out }
}
