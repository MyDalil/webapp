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

// Seule la navigation HTML affiche le lien de connexion. En MCP, pas de flux SSE.
const adminUrl = 'https://www.mydalil.com/api/mcp/admin'

const connection = `<!doctype html><html lang="fr"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>MyDalil · Connexion IA</title>
<main style="font:1rem/1.5 system-ui,sans-serif;max-width:34rem;margin:3rem auto;padding:0 1rem;color:#18251f">
<h1>Connecter une IA</h1><p>Adresse du serveur à ajouter dans Codex, Claude Code ou ChatGPT</p>
<code style="user-select:all;overflow-wrap:anywhere">${adminUrl}</code>
<p>Seul votre compte MyDalil peut autoriser une application.</p>
<a style="color:#075837" href="/admin#acces-mcp">Gérer mes connexions</a></main></html>`

export const methodNotAllowed = (req?: Request) => {
  const headers = { 'cache-control': 'no-store', vary: 'Accept' }
  if (!req?.headers.get('accept')?.includes('text/html') || req.headers.get('accept')?.includes('text/event-stream')) {
    return reply(405, null, { ...headers, allow: 'POST, OPTIONS' })
  }
  if (new URL(req.url).pathname !== '/api/mcp/admin') {
    return new Response('<!doctype html><html lang="fr"><meta charset="utf-8"><title>MyDalil</title><h1>Serveur MCP de DALIL</h1><p>Ajoutez https://www.mydalil.com/api/mcp dans votre application pour consulter le guide public.</p></html>', {
      status: 405, headers: { ...headers, allow: 'POST, OPTIONS', 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex' },
    })
  }
  return new Response(connection, { status: 200, headers: {
    ...headers, 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex',
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    'referrer-policy': 'no-referrer',
  } })
}
export const preflight = () => reply(204, null)
