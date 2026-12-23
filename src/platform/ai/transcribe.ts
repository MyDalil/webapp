import 'server-only'
import { getVercelOidcToken } from '@vercel/oidc'
import { recordAi } from './budget'
import { MOTS_LIEUX } from '@/platform/referentiel/voix'

/**
 * Transcription d’un vocal (Telegram, WhatsApp, dictée de /admin) par la passerelle IA de Vercel (5 déc. 2026) :
 * aucune clé OpenAI. Sur Vercel : jeton OIDC du projet ; ailleurs : AI_GATEWAY_API_KEY si présente.
 * Modèle : Whisper (choix de Rad du 19 nov. 2026), réglable par TRANSCRIBE_MODEL (identifiant de la passerelle).
 * Source : vercel.com/docs/ai-gateway/modalities/speech-to-text (POST /v4/ai/transcription-model).
 */
export const TRANSCRIBE_URL = 'https://ai-gateway.vercel.sh/v4/ai/transcription-model'
export const TRANSCRIBE_MODEL_DEFAULT = 'openai/whisper-1'
/** Tarif par seconde d’audio (µ$), catalogue de la passerelle du 5 déc. 2026 ; inconnu → le plus cher relevé. */
const PER_SECOND: Record<string, number> = { 'openai/whisper-1': 100, 'openai/gpt-transcribe': 75, 'microsoft/mai-transcribe-2.5': 27.78 }
const MAX_PER_SECOND = 284
/** Langues attendues (algérien et français mélangés) : indication acceptée par GPT-Transcribe, pas par Whisper. */
const LANGS = ['fr', 'ar']
export const MAX_AUDIO_BYTES = 25 * 1024 * 1024

export const transcribeModel = (env: Record<string, string | undefined> = process.env) => env.TRANSCRIBE_MODEL?.trim() || TRANSCRIBE_MODEL_DEFAULT
export const transcriptionConfigured = (env: Record<string, string | undefined> = process.env) => Boolean(env.VERCEL || env.AI_GATEWAY_API_KEY)
export const transcriptionCost = (model: string, seconds: number) => Math.ceil(Math.max(seconds, 1) * (PER_SECOND[model] ?? MAX_PER_SECOND))

/** Type de média normalisé (Telegram envoie « audio/ogg » ; un navigateur « audio/webm;codecs=opus »). */
export const mediaTypeOf = (mime: string) => (mime.split(';')[0]?.trim().toLowerCase() || 'audio/ogg')

async function token(): Promise<string | null> {
  if (process.env.VERCEL) {
    try {
      return await getVercelOidcToken()
    } catch (e) {
      console.error(`[voix] jeton OIDC indisponible : ${(e as Error).message}`)
    }
  }
  return process.env.AI_GATEWAY_API_KEY?.trim() || null
}

/** Texte entendu, ou null (passerelle absente, audio vide ou trop lourd, échec) : l’appelant répond « écrivez votre message ». */
export async function transcribe(bytes: Uint8Array, mime: string, memberId: number | null = null, forced?: string, opts: { langs?: string[]; timeoutMs?: number; record?: boolean } = {}): Promise<string | null> {
  if (!bytes.length || bytes.length > MAX_AUDIO_BYTES) return null
  const key = await token()
  if (!key) return null
  const model = forced ?? transcribeModel()
  try {
    const r = await fetch(TRANSCRIBE_URL, {
      method: 'POST',
      signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
      headers: {
        authorization: `Bearer ${key}`,
        'ai-gateway-protocol-version': '0.0.1',
        'ai-transcription-model-specification-version': '4',
        'ai-model-id': model,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ audio: Buffer.from(bytes).toString('base64'), mediaType: mediaTypeOf(mime), ...(model === 'openai/gpt-transcribe' ? { providerOptions: { openai: { languages: opts.langs ?? LANGS, keywords: MOTS_LIEUX } } } : {}) }),
    })
    if (!r.ok) {
      console.error(`[voix] échec HTTP ${r.status} ${model} : ${(await r.text()).slice(0, 300)}`)
      return null
    }
    const j = (await r.json()) as { text?: string; durationInSeconds?: number }
    const seconds = Number(j.durationInSeconds) || Math.ceil(bytes.length / 4000)
    // Écoute en direct : un seul enregistrement, à la fin de la phrase (`/api/voix`).
    if (opts.record !== false) await recordAi('voice', memberId, { inputTokens: 0, outputTokens: 0, model, costMicros: transcriptionCost(model, seconds) }).catch(() => {})
    return j.text?.trim() || null
  } catch (e) {
    console.error(`[voix] appel interrompu ${model} : ${(e as Error).name}`)
    return null
  }
}
