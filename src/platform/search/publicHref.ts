import { ROUTE_ALIASES, SITE_ROUTE_GROUPS } from '../siteRoutes'

const pattern = (route: string) => new RegExp('^' + route.split('/').map((part) =>
  part.startsWith('[') ? '[^/]+' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
).join('/') + '$')

const privateRoutes = [...SITE_ROUTE_GROUPS.auth, ...SITE_ROUTE_GROUPS.private].map(pattern)
const privatePrefixes = [
  ...[...SITE_ROUTE_GROUPS.auth, ...SITE_ROUTE_GROUPS.private].filter((path) => !path.includes('[')),
  ...ROUTE_ALIASES.map(([source]) => source),
]
const publicRoutes = SITE_ROUTE_GROUPS.public.map(pattern)

/** L’index public ne publie que des liens locaux vers une page publique déclarée. */
export function isPublicSearchHref(href: unknown): href is string {
  if (typeof href !== 'string' || !href.startsWith('/') || href.startsWith('//') || /[\u0000-\u0020\u007f\\]/.test(href)) return false
  const raw = href.split(/[?#]/, 1)[0].replace(/\/$/, '') || '/'
  const parts: string[] = []
  try {
    for (const part of raw.slice(1).split('/')) {
      const segment = decodeURIComponent(part)
      if (segment === '.' || segment === '..' || /[\u0000-\u0020\u007f/\\%?#]/.test(segment)) return false
      parts.push(segment)
    }
  } catch {
    return false
  }
  const path = '/' + parts.join('/')
  if (privatePrefixes.some((p) => path === p || path.startsWith(p + '/')) || privateRoutes.some((p) => p.test(path))) return false
  return publicRoutes.some((p) => p.test(path))
}
