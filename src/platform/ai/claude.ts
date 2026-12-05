import 'server-only'
import { getVercelOidcToken } from '@vercel/oidc'

/**
 * Appel minimal à l’API d’Anthropic (sans SDK) : un message, réponse courte, délai maximal.
 * Aucune conversation n’est conservée ; le texte n’est pas utilisé pour l’entraînement (conditions de l’API).
 */
export const AI_MODEL = 'claude-haiku-5-5'
/** Tarif Haiku 5.5 (requêtes ≤ 100 000 jetons) en millionièmes de dollar par jeton : 0,10 $ / million en entrée, 0,50 $ / million en sortie. */
export const PRICE_MICROS = { input: 0.1, output: 0.5 }
/** Haiku 5.5 réfléchit avant de répondre : marge de jetons pour la réflexion, en plus de la réponse. */
const THINKING_MARGIN = 1024

/** Sur Vercel : passerelle IA de Vercel, authentifiée par le jeton OIDC du projet (aucune clé à gérer, facturée sur le compte Vercel). Ailleurs : clé Anthropic directe. */
export const aiConfigured = () => Boolean(process.env.VERCEL || process.env.ANTHROPIC_API_KEY)

/** Identifiant passerelle : claude-haiku-5-5 → anthropic/claude-haiku-5.5. */
export const gatewayModel = (m: string) => (m.includes('/') ? m : `anthropic/${m.replace(/-(\d+)-(\d+)$/, '-$1.$2')}`)

/**
 * Modèle de la passerelle Vercel par défaut : gratuit (0 $). L’offre gratuite de la passerelle refuse Haiku 5.5 (403, 5 déc. 2026).
 * Décision de Rad (25 nov. 2026) : un modèle gratuit plutôt que Haiku payant. Pour changer : variable AI_GATEWAY_MODEL (ex. anthropic/claude-haiku-5.5, après achat de crédit).
 */
export const FREE_GATEWAY_MODEL = 'nvidia/nemotron-3.5-lightning-free'
const onGateway = (model: string) => process.env.AI_GATEWAY_MODEL?.trim() || (model === AI_MODEL ? FREE_GATEWAY_MODEL : gatewayModel(model))

async function endpoint(model: string): Promise<{ url: string; key: string; model: string } | null> {
  if (process.env.VERCEL) {
    try {
      return { url: 'https://ai-gateway.vercel.sh/v1/messages', key: await getVercelOidcToken(), model: onGateway(model) }
    } catch (e) {
      console.error(`[ia] jeton OIDC indisponible : ${(e as Error).message}`)
    }
  }
  const key = process.env.ANTHROPIC_API_KEY
  return key ? { url: 'https://api.anthropic.com/v1/messages', key, model } : null
}

export type AiReply = { text: string; inputTokens: number; outputTokens: number }

/** Contenu d’un message : texte seul, ou blocs (texte + image en base64). */
export type ClaudeContent = string | Array<{ type: 'text'; text: string } | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } }>

/** `model` : modèle à appeler (défaut AI_MODEL) ; l’agent conversationnel le règle par AI_AGENT_MODEL. */
export async function callClaude(system: string, user: ClaudeContent, maxTokens: number, timeoutMs = 9000, model: string = AI_MODEL): Promise<AiReply | null> {
  const ep = await endpoint(model)
  if (!ep) return null
  const ctrl = new AbortController()
  // Modèle gratuit plus lent (il réfléchit avant de répondre) : 20 s au moins (constaté : 9 s dépassées en production, 5 déc. 2026).
  const timer = setTimeout(() => ctrl.abort(), ep.model === FREE_GATEWAY_MODEL ? Math.max(timeoutMs, 20_000) : timeoutMs)
  // Passerelle Vercel : jeton en « Bearer ». Anthropic direct : clé en « x-api-key ».
  const auth: Record<string, string> = ep.url.startsWith('https://api.anthropic.com') ? { 'x-api-key': ep.key } : { authorization: `Bearer ${ep.key}` }
  const post = (withEffort: boolean) =>
    fetch(ep.url, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', 'anthropic-version': '2023-06-01', ...auth },
      // Pas de `temperature` (refusée par Haiku 5.5) ; effort faible : tâches courtes et cadrées.
      body: JSON.stringify({ model: ep.model, max_tokens: maxTokens + THINKING_MARGIN, ...(withEffort ? { output_config: { effort: 'low' } } : {}), system, messages: [{ role: 'user', content: user }] }),
    })
  try {
    let res = await post(true)
    // Paramètre refusé par ce modèle : on relance une fois sans réglage d’effort.
    if (res.status === 400) {
      console.error(`[ia] 400 ${ep.model} : ${(await res.text()).slice(0, 300)}`)
      res = await post(false)
    }
    if (!res.ok) {
      console.error(`[ia] échec HTTP ${res.status} ${ep.model} : ${(await res.text()).slice(0, 300)}`)
      return null
    }
    const d = (await res.json()) as { stop_reason?: string; content?: { type: string; text?: string }[]; usage?: { input_tokens?: number; output_tokens?: number } }
    if (d.stop_reason === 'refusal') return null
    const text = (d.content ?? []).filter((c) => c.type === 'text').map((c) => c.text ?? '').join('').trim()
    return { text, inputTokens: d.usage?.input_tokens ?? 0, outputTokens: d.usage?.output_tokens ?? 0 }
  } catch (e) {
    console.error(`[ia] appel interrompu ${ep.model} : ${(e as Error).name} ${(e as Error).message}`)
    return null
  } finally {
    clearTimeout(timer)
  }
}
