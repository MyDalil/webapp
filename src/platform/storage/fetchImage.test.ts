import { describe, expect, it } from 'vitest'
import { allowedImageUrl, fetchImage, fromBase64 } from './fetchImage'

describe('photo par adresse : liste fermée (OWASP MCP)', () => {
  it('accepte les banques libres et notre stockage en https', () => {
    expect(allowedImageUrl('https://upload.wikimedia.org/a.jpg')).not.toBeNull()
    expect(allowedImageUrl('https://abc.public.blob.vercel-storage.com/x.webp')).not.toBeNull()
  })
  it('refuse http, autre hôte, IP, identifiants, port, sous-domaine piégé', () => {
    for (const u of ['http://images.pexels.com/a.jpg', 'https://evil.com/a.jpg', 'https://169.254.169.254/latest', 'https://user:pw@images.pexels.com/a.jpg', 'https://images.pexels.com:8443/a.jpg', 'https://images.pexels.com.evil.com/a.jpg', 'file:///etc/passwd'])
      expect(allowedImageUrl(u), u).toBeNull()
  })
  it('redirection hors liste refusée', async () => {
    const fetcher = async () => new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/x' } })
    expect(await fetchImage('https://images.pexels.com/a.jpg', fetcher)).toEqual({ error: 'Redirection vers une adresse refusée.' })
  })
  it('trop lourd refusé', async () => {
    const fetcher = async () => new Response(new Uint8Array(5 * 1024 * 1024))
    expect(await fetchImage('https://images.pexels.com/a.jpg', fetcher)).toEqual({ error: 'Photo trop lourde (4 Mo maximum).' })
  })
})

describe('photo en base64', () => {
  it('lit avec ou sans préfixe, refuse le reste', () => {
    expect(fromBase64('data:image/png;base64,aGVsbG8=')?.toString()).toBe('hello')
    expect(fromBase64('aGVsbG8=')?.toString()).toBe('hello')
    expect(fromBase64('pas du base64 !')).toBeNull()
  })
})
