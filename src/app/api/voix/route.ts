import { sql } from '@payloadcms/db-postgres'
import { fail, json, payload } from '@/platform/http'
import { recordAi } from '@/platform/ai'
import { transcribe, transcriptionConfigured, transcriptionCost } from '@/platform/ai/transcribe'
import { newTicket, validTicket } from '@/platform/ai/voixTicket'
import { clientId, guard } from '@/platform/security/rateLimit'
import { siteSecret } from '@/platform/security/siteSecret'

/**
 * Transcription en direct des visiteurs (23 déc. 2026, demande de Rad) : le navigateur envoie la phrase en cours environ
 * chaque seconde, le texte revient en moins d’une seconde ; la langue est reconnue seule. L’audio n’est ni gardé ni noté.
 * Sans réponse (crédit épuisé, plafond, panne), le navigateur reprend avec sa propre reconnaissance vocale.
 */
const MODEL = 'openai/gpt-transcribe'
/** 25 s d’audio au plus par envoi : WAV mono 16 bits, 16 kHz. */
const MAX_BYTES = 44 + 25 * 32_000
/** Dépense mensuelle des visiteurs, sous le crédit offert (5 $), pour laisser sa part au bot de l’équipe. */
const MONTH_MICROS = 4_000_000

/** Audio accepté par laissez-passer (≈ 2 min, renvois compris) ; mémoire de l’instance, sans écriture en base. */
const MAX_TICKET_BYTES = 4_000_000
/** Dépense notée d’avance pour une phrase : 30 s d’audio envoyées, renvois compris. */
const PHRASE_SECONDS = 30
const sent = new Map<string, number>()

async function monthVoice(): Promise<number> {
  const db = (await payload()).db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }
  const { rows } = await db.drizzle.execute(sql`SELECT COALESCE(SUM(cost_micros), 0)::bigint AS s FROM ai_usage WHERE feature = 'voice' AND created_at >= date_trunc('month', now())`)
  return Number(rows[0]?.s ?? 0)
}

export async function POST(req: Request) {
  if (!transcriptionConfigured()) return fail('Transcription indisponible.', 503)
  const size = Number(req.headers.get('content-length') ?? 0)
  if (size > MAX_BYTES) return fail('Phrase trop longue.', 413)
  const [secret, who] = await Promise.all([siteSecret(), clientId()])
  let ticket = req.headers.get('x-voix')
  if (!validTicket(secret, who, ticket)) {
    const limited = await guard('voix', 40, 3600)
    if (limited) return limited
    if ((await monthVoice()) >= MONTH_MICROS) return fail('Transcription indisponible.', 503)
    ticket = newTicket(secret, who)
    if (sent.size > 500) sent.clear()
    await recordAi('voice', null, { inputTokens: 0, outputTokens: 0, model: MODEL, costMicros: transcriptionCost(MODEL, PHRASE_SECONDS) }).catch(() => {})
  }
  const bytes = new Uint8Array(await req.arrayBuffer())
  if (bytes.length > MAX_BYTES) return fail('Phrase trop longue.', 413)
  const total = (sent.get(ticket!) ?? 0) + bytes.length
  if (total > MAX_TICKET_BYTES) return fail('Phrase trop longue.', 413)
  sent.set(ticket!, total)
  // Seulement le WAV que fabrique notre page : en-tête « RIFF…WAVE ».
  if (bytes.length < 3200 || String.fromCharCode(...bytes.slice(0, 4)) !== 'RIFF' || String.fromCharCode(...bytes.slice(8, 12)) !== 'WAVE') return fail('Audio non reconnu.', 400)
  const text = await transcribe(bytes, 'audio/wav', null, MODEL, { langs: new URL(req.url).searchParams.get('l') === 'en' ? ['en', 'fr', 'ar'] : ['fr', 'ar'], timeoutMs: 8000, record: false })
  if (text === null) return fail('Transcription indisponible.', 503)
  return json({ text, ticket })
}
