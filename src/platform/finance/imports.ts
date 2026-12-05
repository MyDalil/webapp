import 'server-only'
import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { monthBounds } from './report'

/**
 * Import automatique des coûts du mois (idempotent : une clé par source, mois et service ; un nouvel import met à jour).
 * - Vercel : API officielle « List FOCUS billing charges » (GET https://api.vercel.com/v1/billing/charges, JSONL),
 *   jeton VERCEL_BILLING_TOKEN et équipe VERCEL_TEAM_ID. La ligne « AI Gateway » est écartée : l’IA est importée à part.
 * - IA : total du journal ai-usage du mois (tarif du modèle appelé), sans jeton.
 */
export const CHARGES_URL = 'https://api.vercel.com/v1/billing/charges'
const isAiGateway = (service: string) => /ai\s*gateway/i.test(service)

export type Charge = { service: string; montant: number; devise: string }

/** JSONL FOCUS → total par service et devise (lignes illisibles ignorées). */
export function parseCharges(jsonl: string): Charge[] {
  const by = new Map<string, Charge>()
  for (const line of jsonl.split('\n')) {
    if (!line.trim()) continue
    let r: { ServiceName?: unknown; BilledCost?: unknown; BillingCurrency?: unknown }
    try {
      r = JSON.parse(line)
    } catch {
      continue
    }
    const service = typeof r.ServiceName === 'string' && r.ServiceName.trim() ? r.ServiceName.trim() : 'Autre'
    const cost = Number(r.BilledCost)
    const devise = typeof r.BillingCurrency === 'string' ? r.BillingCurrency : 'USD'
    if (!Number.isFinite(cost) || isAiGateway(service)) continue
    const k = `${service}|${devise}`
    const prev = by.get(k)
    by.set(k, { service, devise, montant: (prev?.montant ?? 0) + cost })
  }
  return [...by.values()].map((c) => ({ ...c, montant: Math.round(c.montant * 100) / 100 })).filter((c) => c.montant > 0)
}

const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
const categorieOf = (service: string) => (/neon|postgres|database/i.test(service) ? 'base-de-donnees' : 'hebergement')

async function upsert(p: Payload, cle: string, data: Record<string, unknown>) {
  const found = (await p.find({ collection: 'depenses' as never, where: { cle: { equals: cle } } as never, limit: 1, depth: 0, overrideAccess: true })).docs[0] as { id: number } | undefined
  if (found) await p.update({ collection: 'depenses' as never, id: found.id, data: data as never, depth: 0, overrideAccess: true })
  else await p.create({ collection: 'depenses' as never, data: { ...data, cle } as never, depth: 0, overrideAccess: true })
}

export type ImportResult = { mois: string; vercel: number | 'jeton absent' | 'échec'; ia: number }

export async function importCosts(p: Payload, month: string): Promise<ImportResult> {
  const { start, end } = monthBounds(month)
  const date = start.toISOString()
  // IA : journal interne.
  const { rows } = await (p.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }).drizzle.execute(
    sql`SELECT COALESCE(SUM(cost_micros), 0)::bigint AS s FROM ai_usage WHERE created_at >= ${date} AND created_at < ${end.toISOString()}`,
  )
  const ia = Math.round(Number(rows[0]?.s ?? 0) / 10_000) / 100
  if (ia > 0) await upsert(p, `ia-${month}`, { libelle: `IA (passerelle Vercel) — ${month}`, montant: ia, devise: 'USD', date, categorie: 'ia', fournisseur: 'Vercel AI Gateway', recurrence: 'aucune', statut: 'validee', source: 'import-ia' })
  // Vercel : API de facturation.
  const token = process.env.VERCEL_BILLING_TOKEN?.trim()
  const team = process.env.VERCEL_TEAM_ID?.trim()
  if (!token || !team) return { mois: month, vercel: 'jeton absent', ia }
  try {
    const url = `${CHARGES_URL}?teamId=${encodeURIComponent(team)}&from=${encodeURIComponent(date)}&to=${encodeURIComponent(end.toISOString())}`
    const r = await fetch(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(30_000) })
    if (!r.ok) {
      console.error(`[finance] facturation Vercel : HTTP ${r.status}`)
      return { mois: month, vercel: 'échec', ia }
    }
    const charges = parseCharges(await r.text())
    for (const c of charges) await upsert(p, `vercel-${month}-${slug(c.service)}-${c.devise.toLowerCase()}`, { libelle: `Vercel — ${c.service} — ${month}`, montant: c.montant, devise: c.devise, date, categorie: categorieOf(c.service), fournisseur: 'Vercel', recurrence: 'aucune', statut: 'validee', source: 'import-vercel' })
    return { mois: month, vercel: charges.length, ia }
  } catch (e) {
    console.error('[finance] facturation Vercel', (e as Error).name)
    return { mois: month, vercel: 'échec', ia }
  }
}
