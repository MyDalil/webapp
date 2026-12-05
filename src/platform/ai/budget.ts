import 'server-only'
import { sql } from '@payloadcms/db-postgres'
import { TEAM, layout, send } from '@/platform/mail'
import { payload } from '@/platform/http'
import { notifyStaff } from '@/platform/telegram/notify'
import { aiConfigured, callClaude, type AiReply } from './claude'
import { AI_MODEL, budgetLevel, costMicros, modelKey, monthlyBudgetMicros } from './models'

/**
 * Garde-fous de l’IA (décisions de Rad) :
 * - comptes membres vérifiés seulement, quota quotidien par compte ;
 * - plafond mensuel global 30 $ (AI_MONTHLY_BUDGET_USD) : alerte à 80 % (Telegram + email, une fois par mois) ;
 *   à 100 %, les usages du site et les tâches s’arrêtent, la conversation de l’équipe passe à Haiku seul.
 */
export const DAILY_QUOTA = Number(process.env.AI_DAILY_QUOTA) || 20
export const MONTHLY_BUDGET_MICROS = monthlyBudgetMicros()
export const MAX_INPUT_CHARS = 600

type Db = { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }
const db = async () => (await payload()).db as unknown as Db

export async function monthSpentMicros() {
  const { rows } = await (await db()).drizzle.execute(sql`SELECT COALESCE(SUM(cost_micros), 0)::bigint AS s FROM ai_usage WHERE created_at >= date_trunc('month', now())`)
  return Number(rows[0]?.s ?? 0)
}

async function usedToday(memberId: number) {
  const { rows } = await (await db()).drizzle.execute(
    sql`SELECT COUNT(*)::int AS n FROM ai_usage WHERE member_id = ${memberId} AND created_at >= (date_trunc('day', now() AT TIME ZONE 'Africa/Algiers') AT TIME ZONE 'Africa/Algiers')`,
  )
  return Number(rows[0]?.n ?? 0)
}

export type AiGate = { ok: true; remaining: number } | { ok: false; reason: 'account' | 'quota' | 'budget' | 'off' }

/** L’IA peut-elle être utilisée pour ce compte membre maintenant ? */
export async function aiGate(member: { id: number; _verified?: boolean | null } | null): Promise<AiGate> {
  if (!aiConfigured()) return { ok: false, reason: 'off' }
  if (!member?._verified) return { ok: false, reason: 'account' }
  const [today, spent] = await Promise.all([usedToday(member.id), monthSpentMicros()])
  if (spent >= MONTHLY_BUDGET_MICROS) return { ok: false, reason: 'budget' }
  if (today >= DAILY_QUOTA) return { ok: false, reason: 'quota' }
  return { ok: true, remaining: DAILY_QUOTA - today - 1 }
}

/** Tâche ou outil de l’équipe (traduction, texte alternatif, assistant pro) : arrêt au plafond mensuel. */
export async function staffAiGate(): Promise<{ ok: true } | { ok: false; reason: 'budget' | 'off' }> {
  if (!aiConfigured()) return { ok: false, reason: 'off' }
  if ((await monthSpentMicros()) >= MONTHLY_BUDGET_MICROS) return { ok: false, reason: 'budget' }
  return { ok: true }
}

export type AiFeature = 'reformulate' | 'understand' | 'agent' | 'translate' | 'alt-text' | 'channel' | 'voice'

const usd = (n: number) => `${(n / 1_000_000).toFixed(2)} $`

/** Alerte une seule fois par mois et par seuil (80 %, 100 %) : Telegram de l’équipe et email. */
export async function budgetAlerts(spent: number) {
  const level = budgetLevel(spent, MONTHLY_BUDGET_MICROS)
  if (level === 'ok') return
  const month = new Date().toISOString().slice(0, 7)
  const key = level === 'plafond' ? `${month.slice(2)}+P` : month
  const { rows } = await (await db()).drizzle.execute(sql`INSERT INTO ai_budget_alerts (month) VALUES (${key}) ON CONFLICT DO NOTHING RETURNING month`)
  if (!rows.length) return
  const text =
    level === 'plafond'
      ? `IA DALIL : plafond mensuel atteint (${usd(spent)} / ${usd(MONTHLY_BUDGET_MICROS)}). Retour à Claude Haiku seul pour la conversation de l’équipe ; IA du site et tâches arrêtées jusqu’au 1er du mois.`
      : `IA DALIL : 80 % du plafond mensuel atteint (${usd(spent)} / ${usd(MONTHLY_BUDGET_MICROS)}). À 100 %, retour à Claude Haiku seul.`
  await notifyStaff(text)
  await send(process.env.AI_ALERT_EMAIL || TEAM, text.split('.')[0], layout('Budget IA.', `<p>${text}</p><p>Pour changer le plafond : variable <code>AI_MONTHLY_BUDGET_USD</code> dans Vercel.</p>`)).catch(() => {})
}

/** Enregistre un appel (memberId null : équipe ou tâche) au tarif du modèle appelé, puis contrôle les seuils. */
export async function recordAi(feature: AiFeature, memberId: number | null, r: Pick<AiReply, 'inputTokens' | 'outputTokens' | 'model'> & { costMicros?: number }) {
  const p = await payload()
  const cost = r.costMicros ?? costMicros(r.model, r.inputTokens, r.outputTokens)
  await p.create({ collection: 'ai-usage', overrideAccess: true, data: { feature, ...(memberId == null ? {} : { member: memberId }), inputTokens: r.inputTokens, outputTokens: r.outputTokens, costMicros: cost, model: modelKey(r.model) } as never })
  await budgetAlerts(await monthSpentMicros()).catch((e) => console.error('[ia] alerte budget', e))
}

/**
 * Appel de l’équipe (orchestrateur, compréhension) : jamais bloqué par le plafond, mais ramené à Haiku au plafond.
 * Null si l’IA est absente ou en panne : l’appelant se replie sur les commandes.
 */
export async function teamAiCall(system: string, user: string, maxTokens: number, opts: { model?: string; timeoutMs?: number; feature?: AiFeature } = {}): Promise<string | null> {
  if (!aiConfigured()) return null
  let model = opts.model ?? AI_MODEL
  if (model !== AI_MODEL) {
    const spent = await monthSpentMicros().catch(() => MONTHLY_BUDGET_MICROS)
    if (spent >= MONTHLY_BUDGET_MICROS) model = AI_MODEL
  }
  const r = await callClaude(system, user, maxTokens, opts.timeoutMs ?? 9000, model)
  if (!r) return null
  await recordAi(opts.feature ?? 'agent', null, r).catch(() => {})
  return r.text
}
