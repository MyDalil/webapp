import { MAX_UPLOAD_BYTES } from './images'

/**
 * Téléchargement d'une photo donnée par une IA (8 déc. 2026). OWASP MCP : jamais d'adresse arbitraire.
 * Seulement https, seulement les hôtes de la liste (banques de photos libres, Wikimedia, notre stockage),
 * redirections revérifiées (3 au plus), 4 Mo au plus, 15 s au plus. Toute autre photo : envoi en base64.
 */
export const IMAGE_HOSTS = [
  'upload.wikimedia.org',
  'images.pexels.com',
  'cdn.pixabay.com',
  'pixabay.com',
  'images.unsplash.com',
  'plus.unsplash.com',
  'www.mydalil.com',
  'mydalil.com',
] as const
const HOST_SUFFIXES = ['.public.blob.vercel-storage.com'] as const

export function allowedImageUrl(raw: string): URL | null {
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    return null
  }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) return null
  const host = u.hostname.toLowerCase()
  return (IMAGE_HOSTS as readonly string[]).includes(host) || HOST_SUFFIXES.some((s) => host.endsWith(s)) ? u : null
}

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>

export async function fetchImage(raw: string, fetcher: Fetcher = fetch): Promise<{ data: Buffer } | { error: string }> {
  const first = allowedImageUrl(raw)
  if (!first) return { error: `Adresse refusée. Hôtes acceptés : ${IMAGE_HOSTS.join(', ')}, stockage DALIL. Sinon, envoyez la photo en base64.` }
  let url: URL = first
  for (let hop = 0; hop < 4; hop++) {
    const res = await fetcher(url.href, { redirect: 'manual', headers: { Accept: 'image/jpeg,image/png,image/webp', 'User-Agent': 'DALIL/1.0 (mydalil.com)' }, signal: AbortSignal.timeout(15_000) })
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get('location')
      const target: URL | null = next ? allowedImageUrl(new URL(next, url).href) : null
      if (!target) return { error: 'Redirection vers une adresse refusée.' }
      url = target
      continue
    }
    if (!res.ok || !res.body) return { error: `Photo introuvable (${res.status}).` }
    const declared = Number(res.headers.get('content-length') ?? 0)
    if (declared > MAX_UPLOAD_BYTES) return { error: 'Photo trop lourde (4 Mo maximum).' }
    const chunks: Buffer[] = []
    let size = 0
    const reader = res.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_UPLOAD_BYTES) {
        await reader.cancel().catch(() => {})
        return { error: 'Photo trop lourde (4 Mo maximum).' }
      }
      chunks.push(Buffer.from(value))
    }
    return { data: Buffer.concat(chunks) }
  }
  return { error: 'Trop de redirections.' }
}

/** Base64 (avec ou sans préfixe data:) → octets ; null si illisible ou trop lourd. */
export function fromBase64(b64: string): Buffer | null {
  const body = b64.replace(/^data:image\/[a-z+]+;base64,/i, '').replace(/\s+/g, '')
  if (!body || body.length > Math.ceil((MAX_UPLOAD_BYTES * 4) / 3) + 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(body)) return null
  return Buffer.from(body, 'base64')
}
