import 'server-only'

/**
 * Appel minimal à l’API d’Anthropic (sans SDK) : un message, réponse courte, délai maximal.
 * Aucune conversation n’est conservée ; le texte n’est pas utilisé pour l’entraînement (conditions de l’API).
 */
export const AI_MODEL = 'claude-haiku-5-5'
/** Tarif Haiku 5.5 (requêtes ≤ 100 000 jetons) en millionièmes de dollar par jeton : 0,10 $ / million en entrée, 0,50 $ / million en sortie. */
export const PRICE_MICROS = { input: 0.1, output: 0.5 }
/** Haiku 5.5 réfléchit avant de répondre : marge de jetons pour la réflexion, en plus de la réponse. */
const THINKING_MARGIN = 1024

export const aiConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY)

export type AiReply = { text: string; inputTokens: number; outputTokens: number }

/** Contenu d’un message : texte seul, ou blocs (texte + image en base64). */
export type ClaudeContent = string | Array<{ type: 'text'; text: string } | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } }>

/** `model` : modèle à appeler (défaut AI_MODEL) ; l’agent conversationnel le règle par AI_AGENT_MODEL. */
export async function callClaude(system: string, user: ClaudeContent, maxTokens: number, timeoutMs = 9000, model: string = AI_MODEL): Promise<AiReply | null> {
  const key = process.env.ANTHROPIC_API_KEY
  if (!key) return null
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  const post = (withEffort: boolean) =>
    fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      // Pas de `temperature` (refusée par Haiku 5.5) ; effort faible : tâches courtes et cadrées.
      body: JSON.stringify({ model, max_tokens: maxTokens + THINKING_MARGIN, ...(withEffort ? { output_config: { effort: 'low' } } : {}), system, messages: [{ role: 'user', content: user }] }),
    })
  try {
    let res = await post(true)
    // Paramètre refusé par ce modèle : on relance une fois sans réglage d’effort.
    if (res.status === 400) {
      const body = await res.text()
      console.error(`[ia] 400 ${model} : ${body.slice(0, 300)}`)
      res = await post(false)
    }
    if (!res.ok) {
      console.error(`[ia] échec HTTP ${res.status} ${model} : ${(await res.text()).slice(0, 300)}`)
      return null
    }
    const d = (await res.json()) as { stop_reason?: string; content?: { type: string; text?: string }[]; usage?: { input_tokens?: number; output_tokens?: number } }
    if (d.stop_reason === 'refusal') return null
    const text = (d.content ?? []).filter((c) => c.type === 'text').map((c) => c.text ?? '').join('').trim()
    return { text, inputTokens: d.usage?.input_tokens ?? 0, outputTokens: d.usage?.output_tokens ?? 0 }
  } catch (e) {
    console.error(`[ia] appel interrompu ${model} : ${(e as Error).name} ${(e as Error).message}`)
    return null
  } finally {
    clearTimeout(timer)
  }
}
