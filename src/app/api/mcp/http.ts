import 'server-only'
import { handleBody, rpcError, type McpTools } from '@/platform/actions/mcp'
import { isLang } from '@/platform/i18n'
import type { Lang } from '@/platform/actions/types'

/** En-têtes CORS : clients MCP web (claude.ai, chatgpt.com…). Jeton Bearer, jamais de cookie. */
export const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, GET, OPTIONS',
  'access-control-allow-headers': 'content-type, authorization, mcp-protocol-version, mcp-session-id, accept',
  'access-control-expose-headers': 'www-authenticate, mcp-protocol-version',
  'access-control-max-age': '86400',
}

export const reply = (status: number, body: unknown | null, extra: Record<string, string> = {}) =>
  new Response(body === null ? null : JSON.stringify(body), { status, headers: { ...CORS, 'cache-control': 'no-store', ...(body === null ? {} : { 'content-type': 'application/json' }), ...extra } })

export const langOfUrl = (url: string): Lang => {
  const l = new URL(url).searchParams.get('lang')
  return isLang(l) ? l : 'fr'
}

/** Lit le corps JSON (64 Ko au plus) et répond selon le protocole. */
export async function answer(req: Request, tools: McpTools): Promise<Response> {
  const text = await req.text()
  if (text.length > 65536) return reply(413, rpcError(null, -32600, 'Requête trop volumineuse.'))
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return reply(400, rpcError(null, -32700, 'JSON illisible.'))
  }
  const r = await handleBody(body, tools)
  return reply(r.status, r.body)
}

/**
 * GET : le transport MCP « Streamable HTTP » sans flux SSE répond 405 (spécification MCP). Un navigateur reçoit
 * en plus une page lisible (8 déc. 2026, Rad : « l’adresse ne s’ouvre pas, erreur 405 ») : l’adresse se colle
 * dans Claude ou ChatGPT, elle ne s’ouvre pas dans un navigateur.
 */
export const methodNotAllowed = (req?: Request) => {
  if (!req?.headers.get('accept')?.includes('text/html')) return reply(405, null, { allow: 'POST, OPTIONS' })
  const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Serveur MCP DALIL</title><body style="font:16px/1.5 system-ui,sans-serif;max-width:36rem;margin:3rem auto;padding:0 1rem;color:#1a1a1a"><h1 style="font-size:1.3rem">Serveur MCP de DALIL</h1><p>Cette adresse est faite pour une IA, pas pour un navigateur. Il est normal qu’elle ne s’ouvre pas ici.</p><p><b>Claude</b> : Paramètres › Connecteurs › Ajouter un connecteur personnalisé, puis collez l’adresse.<br><b>ChatGPT</b> : Paramètres › Applications et connecteurs › mode développeur › Créer, puis collez l’adresse.</p><p>La connexion se fait ensuite avec votre compte /admin.</p></body></html>`
  return new Response(html, { status: 405, headers: { allow: 'POST, OPTIONS', 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } })
}
export const preflight = () => reply(204, null)
