import { INDEXNOW_KEY } from '@/platform/seo/indexnow'

// Clé IndexNow (publique par conception) : Bing la lit pour vérifier que le site est bien l'auteur des signalements.
export const dynamic = 'force-static'

export function GET() {
  return new Response(INDEXNOW_KEY, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
