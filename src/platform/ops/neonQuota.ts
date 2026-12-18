import 'server-only'
import { alertTeam } from '@/platform/alerts'
import { lastSuccess } from '@/platform/tasks/run'
import { assessQuota, parseWatch, type QuotaReading, type QuotaReport } from './neonQuotaCore'

/**
 * Veille des quotas Neon gratuits (18 déc. 2026, décision de Rad : « c'est au bot de surveiller, pas à moi »).
 * Chaque nuit, dans la passe quotidienne : lit la consommation du mois de chaque base suivie (API Neon, une clé
 * limitée à un seul projet par base). Silence si le mois tient dans le gratuit. Sinon, une seule décision par mois et
 * par base sur Telegram (coupure prévue ou réelle, date, coût, où agir). Le bot n'a aucun droit sur la facturation.
 * Variable `NEON_WATCH` (sensible, Vercel) : `nom=projet:clé;nom=projet:clé`. Sans elle : tâche ignorée.
 */
const API = 'https://console.neon.tech/api/v2/projects/'

async function read(name: string, projectId: string, key: string): Promise<QuotaReading> {
  const r = await fetch(API + encodeURIComponent(projectId), { headers: { authorization: `Bearer ${key}`, accept: 'application/json' }, signal: AbortSignal.timeout(10_000), cache: 'no-store' })
  if (!r.ok) throw new Error(`Neon ${name} : HTTP ${r.status}`)
  const p = ((await r.json()) as { project?: Record<string, unknown> }).project ?? {}
  return {
    name,
    computeSeconds: Number(p.compute_time_seconds ?? 0),
    transferBytes: Number(p.data_transfer_bytes ?? 0),
    periodStart: String(p.consumption_period_start ?? ''),
    periodEnd: String(p.consumption_period_end ?? ''),
  }
}

export async function watchNeonQuota(now = new Date()): Promise<(QuotaReport & { erreurs?: string[] }) | { ignoree: string }> {
  const targets = parseWatch(process.env.NEON_WATCH)
  if (!targets.length) return { ignoree: 'NEON_WATCH absent' }
  const readings: QuotaReading[] = []
  const erreurs: string[] = []
  for (const t of targets) {
    try {
      readings.push(await read(t.name, t.projectId, t.key))
    } catch (e) {
      erreurs.push((e as Error).message.slice(0, 120))
    }
  }
  const previous = ((await lastSuccess('veille-neon').catch(() => null))?.result ?? null) as QuotaReport | null
  const report = assessQuota(readings, previous, now)
  if (report.alertes.length) await alertTeam({ text: report.alertes.join('\n') })
  return erreurs.length ? { ...report, erreurs } : report
}
