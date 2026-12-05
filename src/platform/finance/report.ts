/**
 * Calcul du rapport financier mensuel (fonctions pures, testées dans report.test.ts).
 * Aucune conversion de devise : un total par devise (EUR, USD, DZD).
 */
export const DEVISES = ['EUR', 'USD', 'DZD'] as const
export type Devise = (typeof DEVISES)[number]

export const CATEGORIES = [
  { value: 'hebergement', label: 'Hébergement (Vercel)' },
  { value: 'base-de-donnees', label: 'Base de données (Neon)' },
  { value: 'ia', label: 'IA' },
  { value: 'emails', label: 'Emails' },
  { value: 'domaine', label: 'Nom de domaine' },
  { value: 'logiciels', label: 'Logiciels et abonnements' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'juridique', label: 'Juridique et comptabilité' },
  { value: 'materiel', label: 'Matériel' },
  { value: 'autre', label: 'Autre' },
] as const
export type Categorie = (typeof CATEGORIES)[number]['value']
export const categorieLabel = (v: string) => CATEGORIES.find((c) => c.value === v)?.label ?? v

export type Depense = {
  id?: number
  libelle: string
  montant: number
  devise: string
  date: string
  categorie: string
  recurrence?: 'aucune' | 'mensuelle' | 'annuelle' | null
  fin?: string | null
  statut?: 'proposee' | 'validee' | null
}

/** « 2026-12 » → bornes [début, fin) en UTC. */
export function monthBounds(month: string): { start: Date; end: Date } {
  const m = /^(\d{4})-(\d{2})$/.exec(month)
  if (!m) throw new Error(`Mois invalide : ${month} (attendu AAAA-MM).`)
  const y = Number(m[1])
  const mo = Number(m[2]) - 1
  return { start: new Date(Date.UTC(y, mo, 1)), end: new Date(Date.UTC(y, mo + 1, 1)) }
}

export const monthOf = (d: Date) => d.toISOString().slice(0, 7)
export const previousMonth = (now: Date) => monthOf(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)))

/** La dépense compte-t-elle pour ce mois ? Ponctuelle : sa date ; mensuelle : chaque mois actif ; annuelle : le mois anniversaire. */
export function countsIn(d: Depense, month: string): boolean {
  if (d.statut === 'proposee') return false
  const { start, end } = monthBounds(month)
  const at = new Date(d.date)
  const rec = d.recurrence ?? 'aucune'
  if (rec === 'aucune') return at >= start && at < end
  if (at >= end) return false
  if (d.fin && new Date(d.fin) < start) return false
  if (rec === 'mensuelle') return true
  return at.getUTCMonth() === start.getUTCMonth()
}

export type MonthReport = {
  mois: string
  totaux: Record<string, number>
  parCategorie: { categorie: string; devise: string; montant: number }[]
  lignes: { libelle: string; montant: number; devise: string; categorie: string; recurrente: boolean }[]
  recurrentes: number
}

const round = (n: number) => Math.round(n * 100) / 100

export function monthReport(rows: Depense[], month: string): MonthReport {
  const lignes = rows.filter((d) => countsIn(d, month)).map((d) => ({ libelle: d.libelle, montant: round(d.montant), devise: d.devise, categorie: d.categorie, recurrente: (d.recurrence ?? 'aucune') !== 'aucune' }))
  const totaux: Record<string, number> = {}
  const cat = new Map<string, number>()
  for (const l of lignes) {
    totaux[l.devise] = round((totaux[l.devise] ?? 0) + l.montant)
    const k = `${l.categorie}|${l.devise}`
    cat.set(k, round((cat.get(k) ?? 0) + l.montant))
  }
  const parCategorie = [...cat.entries()].map(([k, montant]) => ({ categorie: k.split('|')[0], devise: k.split('|')[1], montant })).sort((a, b) => b.montant - a.montant)
  return { mois: month, totaux, parCategorie, lignes: lignes.sort((a, b) => b.montant - a.montant), recurrentes: lignes.filter((l) => l.recurrente).length }
}

const money = (n: number, devise: string) => `${new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)} ${devise}`
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
export const monthLabel = (month: string) => `${MOIS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`

/** Texte court du rapport (Telegram, email, conversation), avec l’évolution par rapport au mois précédent. */
export function reportText(r: MonthReport, before?: MonthReport): string {
  const devises = Object.keys(r.totaux)
  if (!devises.length) return `Dépenses de ${monthLabel(r.mois)} : aucune dépense enregistrée.`
  const tot = devises
    .map((d) => {
      const prev = before?.totaux[d]
      const delta = prev == null ? '' : ` (${r.totaux[d] - prev >= 0 ? '+' : ''}${money(round(r.totaux[d] - prev), d)} sur un mois)`
      return `${money(r.totaux[d], d)}${delta}`
    })
    .join(' · ')
  const cats = r.parCategorie.slice(0, 6).map((c) => `- ${categorieLabel(c.categorie)} : ${money(c.montant, c.devise)}`)
  return [`Dépenses de ${monthLabel(r.mois)} : ${tot}.`, `${r.lignes.length} ligne(s), dont ${r.recurrentes} récurrente(s).`, ...cats].join('\n')
}
