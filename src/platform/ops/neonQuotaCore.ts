/**
 * Calcul pur de la veille des quotas Neon gratuits (testé). Plan Free, par projet et par mois :
 * 100 CU-heures de calcul (360 000 CU-secondes) et 5 Go de transfert ; au-delà, la base est coupée jusqu'au mois
 * suivant (doc Neon « Plans », mise à jour le 18 déc. 2026).
 */
export const FREE_COMPUTE_SECONDS = 100 * 3600
export const FREE_TRANSFER_BYTES = 5e9
export const LEVELS = [70, 90, 100] as const

export type WatchTarget = { name: string; projectId: string; key: string }
export type QuotaReading = { name: string; computeSeconds: number; transferBytes: number; periodStart: string; periodEnd: string }
export type QuotaLine = { name: string; mois: string; calculPct: number; transfertPct: number; prevuPct: number; palier: number }
export type QuotaReport = { bases: QuotaLine[]; alertes: string[] }

/** `NEON_WATCH` = `nom=projet:clé;nom=projet:clé`. Entrée mal formée : ignorée. */
export function parseWatch(v: string | undefined): WatchTarget[] {
  return (v ?? '')
    .split(/[;\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .flatMap((s) => {
      const m = /^([\w-]+)=([a-z0-9-]+):(\S+)$/.exec(s)
      return m ? [{ name: m[1], projectId: m[2], key: m[3] }] : []
    })
}

const pct = (a: number, b: number) => Math.round((a / b) * 100)

/** Palier atteint : le plus haut de 70, 90, 100 franchi par l'usage, ou 100 si la prévision du mois dépasse le quota. */
function level(usedPct: number, prevuPct: number) {
  const reached = LEVELS.filter((l) => usedPct >= l).pop() ?? 0
  return prevuPct >= 100 ? Math.max(reached, 99) : reached
}

export function assessQuota(readings: QuotaReading[], previous: QuotaReport | null, now = new Date()): QuotaReport {
  const bases: QuotaLine[] = []
  const alertes: string[] = []
  for (const r of readings) {
    const start = Date.parse(r.periodStart)
    const end = Date.parse(r.periodEnd)
    const mois = r.periodStart.slice(0, 7)
    const calculPct = pct(r.computeSeconds, FREE_COMPUTE_SECONDS)
    const transfertPct = pct(r.transferBytes, FREE_TRANSFER_BYTES)
    const used = Math.max(calculPct, transfertPct)
    // Prévision linéaire, seulement après 3 jours du mois (avant, trop de bruit).
    const elapsed = now.getTime() - start
    const prevuPct = Number.isFinite(start) && Number.isFinite(end) && elapsed >= 3 * 86400e3 ? Math.round((used * (end - start)) / elapsed) : used
    const palier = level(used, prevuPct)
    bases.push({ name: r.name, mois, calculPct, transfertPct, prevuPct, palier })
    const before = previous?.bases?.find((b) => b.name === r.name && b.mois === mois)?.palier ?? 0
    if (palier > before) {
      const quoi = calculPct >= transfertPct ? `calcul ${calculPct} %` : `transfert ${transfertPct} %`
      const suite =
        used >= 100
          ? 'Base coupée par Neon jusqu’au 1er du mois. Pour la rallumer : Neon › Billing › passer en Launch, puis revenir en gratuit le mois suivant.'
          : prevuPct >= 100
            ? `Au rythme actuel : ${prevuPct} % à la fin du mois. Neon coupera la base. Pour l’éviter : passer en Launch pour finir le mois (Neon › Billing).`
            : 'Rien à faire pour l’instant.'
      alertes.push(`Base ${r.name} : ${quoi} du gratuit du mois. ${suite}`)
    }
  }
  return { bases, alertes }
}
