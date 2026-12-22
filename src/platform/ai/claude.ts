import 'server-only'
import { getVercelOidcToken } from '@vercel/oidc'
import { AI_MODEL } from './models'

/**
 * Appel minimal à l’API d’Anthropic (sans SDK) : un message, réponse courte, délai maximal.
 * Aucune conversation n’est conservée ; le texte n’est pas utilisé pour l’entraînement (conditions de l’API).
 */
export { AI_MODEL } from './models'
/** Haiku 5.5 réfléchit avant de répondre : marge de jetons pour la réflexion, en plus de la réponse. */
const THINKING_MARGIN = 1024

/**
 * Clé Anthropic de Rad d’abord, en direct (22 déc. 2026, décision de Rad : rester sur OpenAI ou Anthropic, avec sa clé).
 * Sans clé, sur Vercel : passerelle IA (jeton OIDC du projet), qui refuse Claude tant que l’équipe n’a pas de crédit acheté.
 */
export const aiConfigured = () => Boolean(process.env.VERCEL || process.env.ANTHROPIC_API_KEY)

/** Identifiant passerelle : claude-haiku-5-5 → anthropic/claude-haiku-5.5. */
export const gatewayModel = (m: string) => (m.includes('/') ? m : `anthropic/${m.replace(/-(\d+)-(\d+)$/, '-$1.$2')}`)

/** Modèle sur la passerelle. AI_GATEWAY_MODEL remplace seulement le modèle courant (Haiku), jamais le modèle fort. */
const onGateway = (model: string) => (model === AI_MODEL ? process.env.AI_GATEWAY_MODEL?.trim() : '') || gatewayModel(model)

async function endpoint(model: string): Promise<{ url: string; key: string; model: string } | null> {
  const key = process.env.ANTHROPIC_API_KEY?.trim()
  if (key) return { url: 'https://api.anthropic.com/v1/messages', key, model }
  if (process.env.VERCEL) {
    try {
      return { url: 'https://ai-gateway.vercel.sh/v1/messages', key: await getVercelOidcToken(), model: onGateway(model) }
    } catch (e) {
      console.error(`[ia] jeton OIDC indisponible : ${(e as Error).message}`)
    }
  }
  return null
}

/** `model` : modèle réellement appelé (coût calculé à son tarif). */
export type AiReply = { text: string; inputTokens: number; outputTokens: number; model: string }

/** Contenu d’un message : texte seul, ou blocs (texte + image en base64). */
export type ClaudeContent = string | Array<{ type: 'text'; text: string } | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } }>

/** `model` : modèle à appeler (défaut Haiku) ; l’orchestrateur choisit par `chooseModel` (models.ts). */
export async function callClaude(system: string, user: ClaudeContent, maxTokens: number, timeoutMs = 9000, model: string = AI_MODEL): Promise<AiReply | null> {
  const ep = await endpoint(model)
  if (!ep) return null
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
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
    return { text, inputTokens: d.usage?.input_tokens ?? 0, outputTokens: d.usage?.output_tokens ?? 0, model }
  } catch (e) {
    console.error(`[ia] appel interrompu ${ep.model} : ${(e as Error).name} ${(e as Error).message}`)
    return null
  } finally {
    clearTimeout(timer)
  }
}
