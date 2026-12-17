import { after } from 'next/server'
import { absoluteUrl } from './metadata'
import { LANGS_ALL } from '../i18n'
import { isPublicSearchHref } from '../search/publicHref'

/**
 * IndexNow (Bing, Yandex, Naver, Seznam…) : prévient les moteurs dès qu'une page publique change (plan, 17 déc. 2026).
 * L'index de Bing alimente Copilot et la recherche de ChatGPT : une fiche publiée y entre en minutes, pas en jours.
 * La clé est publique par conception (servie à /indexnow.txt) ; envoi en production seulement, sans attendre la réponse.
 * Source : https://www.bing.com/indexnow/getstarted
 */
export const INDEXNOW_KEY = '6f2b9c1e4a7d4e8b9c3f1a2d5e7b8c90'
const ENDPOINT = 'https://api.indexnow.org/indexnow'

export function indexNowUrls(path: string): string[] {
  return LANGS_ALL.map((l) => absoluteUrl(l, path))
}

export function pingIndexNow(paths: string[]) {
  const pub = paths.filter((p) => isPublicSearchHref(p))
  if (process.env.VERCEL_ENV !== 'production' || !pub.length) return
  const urlList = [...new Set(pub.flatMap(indexNowUrls))].slice(0, 10000)
  const host = new URL(urlList[0]).host
  const send = () =>
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `https://${host}/indexnow.txt`, urlList }),
      signal: AbortSignal.timeout(5000),
    }).catch(() => undefined)
  try {
    after(send)
  } catch {
    void send()
  }
}
