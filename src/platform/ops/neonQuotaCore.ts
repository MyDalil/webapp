/**
 * Calcul pur de la veille des quotas Neon gratuits (testé). Plan Free, par projet et par mois :
 * 100 CU-heures de calcul (360 000 CU-secondes) et 5 Go de transfert ; au-delà, la base est coupée jusqu'au mois
 * suivant (doc Neon « Plans », mise à jour le 18 déc. 2026).
 */
export const FREE_COMPUTE_SECONDS = 100 * 3600
export const FREE_TRANSFER_BYTES = 5e9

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

/**
 * Décision seulement (18 déc. 2026, Rad : « pas de seuils, des décisions ») : le bot écrit une fois par mois et par base,
 * quand une coupure est prévue avant la fin du mois ou déjà là. Il donne la date estimée, le coût estimé pour finir le
 * mois en Launch (0,106 $ par CU-heure, aucun minimum) et où le faire. Il n'a aucun droit sur la facturation.
 */
export const LAUNCH_USD_PER_CU_HOUR = 0.106

const fr = (ms: number) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Africa/Algiers' })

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
    const known = Number.isFinite(start) && Number.isFinite(end) && elapsed >= 3 * 86400e3
    const prevuPct = known ? Math.round((used * (end - start)) / elapsed) : used
    const palier = used >= 100 ? 100 : prevuPct >= 100 ? 99 : 0
    bases.push({ name: r.name, mois, calculPct, transfertPct, prevuPct, palier })
    const before = previous?.bases?.find((b) => b.name === r.name && b.mois === mois)?.palier ?? 0
    if (palier === 0 || palier <= before) continue
    const quoi = calculPct >= transfertPct ? 'heures de calcul' : 'transfert de données'
    const restantCuH = known ? Math.max(0, ((r.computeSeconds / elapsed) * (end - now.getTime())) / 3600) : 0
    const cout = Math.max(0.5, Math.ceil(restantCuH * LAUNCH_USD_PER_CU_HOUR * 2) / 2)
    const coupure = known && used > 0 ? fr(start + (elapsed * 100) / used) : 'bientôt'
    const ou = 'Où : console.neon.tech › Billing › Change plan › Launch, puis retour en Free le 1er.'
    alertes.push(
      palier === 100
        ? `Décision à prendre — base ${r.name} coupée par Neon (${quoi} gratuits du mois épuisés). Pour la rallumer avant le 1er : passer en Launch, environ ${cout} $ jusqu’à la fin du mois. ${ou}`
        : `Décision à prendre — base ${r.name} : au rythme actuel, Neon la coupera vers le ${coupure} (${quoi} gratuits du mois épuisés). Pour l’éviter : passer en Launch, environ ${cout} $ jusqu’à la fin du mois. Sinon, rien à faire : elle repart le 1er. ${ou}`,
    )
  }
  return { bases, alertes }
}
