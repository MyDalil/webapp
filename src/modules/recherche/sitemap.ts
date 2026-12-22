import 'server-only'
import { countPublishedPlaces, getCategoryWilayaCounts, getPlaceCounts, getPlaceSitemap, wilayaSlug } from '@/modules/annuaire'
import { CATEGORIES as CLASSIFIED_CATEGORIES, getClassifiedSitemap } from '@/modules/annonces'
import { ROUTES, currentMoments } from '@/modules/contenus'
import { getPractitionerSitemap } from '@/modules/sante'
import { CATEGORIES as SERVICE_CATEGORIES, getProviderSitemap } from '@/modules/services'
import { langPath, stripLang, type Lang } from '@/platform/i18n'
import { SITE } from '@/platform/site'
import { SECTORS } from '@/platform/referentiel/catalog'
import { categoryPath } from '@/platform/referentiel/slug'
import { ROBOTS_PRIVATE_PATHS } from '@/platform/siteRoutes'
import { offSet } from '@/platform/controls/offSections'
import { offKeyForPath, offKeyForPlace } from '@/platform/controls/sections'

/**
 * Plan du site dynamique : uniquement les pages publiques et les contenus publiés (annonces : en ligne et non expirées).
 * Pages privées, de compte ou de formulaire interne exclues. Mis à jour à chaque lecture (cache 1 h), sans redéploiement.
 */
export type SitemapUrl = { loc: string; lastmod?: string }

/** Tranche d’adresses par fichier (limite des moteurs : 50 000 adresses). */
export const PLACES_PER_FILE = 40_000

/** Pages du prototype à ne pas indexer : privées, outils internes, fiches servies depuis Neon. */
const EXCLUDED = new Set(['/recherche', '/professionnels/espace', '/feedback'])

/** Pages dédiées hors du contenu du prototype. */
const DEDICATED = ['/annonces', '/services', '/praticiens', '/que-faire-ce-week-end', '/vie-musulmane']

/** Pages traduites (22 déc. 2026) : les pages générales figurent au plan dans les trois langues. */
const LANGS: Lang[] = ['fr', 'en', 'ar']

const url = (path: string, lastmod?: string): SitemapUrl => ({ loc: `${SITE}${path === '/' ? '' : path}`, lastmod })

/** Noms des fichiers du plan : pages, puis adresses par tranches. */
export async function sitemapFiles(): Promise<string[]> {
  const places = await countPublishedPlaces()
  const chunks = Math.max(1, Math.ceil(places / PLACES_PER_FILE))
  return ['pages', 'categories', 'professionnels', 'annonces', ...Array.from({ length: chunks }, (_, i) => `adresses-${i}`)]
}

/**
 * Adresses d’un fichier du plan, ou null si le nom est inconnu. Une erreur de base n’est jamais masquée par une liste vide
 * (audit A09) : la route répond 503 et les moteurs gardent le dernier plan valide.
 */
export async function sitemapUrls(file: string): Promise<SitemapUrl[] | null> {
  // Rubriques et catégories coupées (/admin/rubriques) : leurs pages sortent du plan (elles répondent « revient sous peu », noindex).
  const off = await offSet()
  const list = await sitemapAll(file)
  if (!list || !off.size) return list
  return list.filter((u) => !offKeyForPath(stripLang(u.loc.slice(SITE.length) || '/'), off) && !(u.place && offKeyForPlace(u.place.sector, u.place.category, off))).map(({ place: _place, ...u }) => u)
}

async function sitemapAll(file: string): Promise<(SitemapUrl & { place?: { sector: string | null; category: string | null } })[] | null> {
  if (file === 'pages') {
    const counts = await getPlaceCounts()
    const content = ROUTES.filter((r) => !EXCLUDED.has(r) && !r.startsWith('/adresses/') && !r.startsWith('/annuaire/'))
    const sectors = SECTORS.map((s) => `/annuaire/${s.slug}`)
    const cities = Object.keys(counts.wilaya)
      .filter((name) => counts.wilaya[name] > 0)
      .map((name) => `/villes/${wilayaSlug(name)}`)
    const services = SERVICE_CATEGORIES.map((c) => `/services/${c.value}`)
    const classifieds = CLASSIFIED_CATEGORIES.map((c) => `/annonces/${c.value}`)
    // Pages saisonnières : seulement les moments publiés et en cours, en français comme le reste du plan (aucun → aucune ligne).
    const moments = (await currentMoments()).filter((m) => !m.lang || m.lang === 'fr')
    const momentUrls = [...new Map(moments.map((m) => [m.slug, url(`/moments/${m.slug}`, m.updatedAt)])).values()]
    return [...[...new Set([...content, ...DEDICATED, ...sectors, ...cities, ...services, ...classifieds])].flatMap((p) => LANGS.map((l) => url(langPath(l, p)))), ...momentUrls]
  }
  // Pages « catégorie » (toutes : jamais vides) et « catégorie × wilaya » (seulement avec au moins une adresse).
  if (file === 'categories') {
    const counts = await getCategoryWilayaCounts()
    const all = SECTORS.flatMap((s) => s.categories.map((c) => categoryPath(s.slug, c)))
    const local = counts.filter((c) => c.wilaya && c.n > 0 && SECTORS.some((s) => s.slug === c.sector && s.categories.includes(c.category))).map((c) => categoryPath(c.sector, c.category, c.wilaya))
    return [...new Set([...all, ...local])].map((p) => url(p))
  }
  if (file === 'professionnels') {
    const [practitioners, providers] = await Promise.all([getPractitionerSitemap(), getProviderSitemap()])
    return [...practitioners.map((p) => url(`/praticiens/${p.slug}`, p.updatedAt)), ...providers.map((p) => url(`/prestataires/${p.slug}`, p.updatedAt))]
  }
  if (file === 'annonces') {
    const list = await getClassifiedSitemap()
    return list.map((a) => url(`/annonces/${a.category}/${a.slug}`, a.updatedAt))
  }
  const m = /^adresses-(\d+)$/.exec(file)
  if (m) {
    const list = await getPlaceSitemap(Number(m[1]) * PLACES_PER_FILE, PLACES_PER_FILE)
    return list.map((p) => ({ ...url(`/adresses/${p.slug}`, p.updatedAt), place: { sector: p.sector, category: p.category } }))
  }
  return null
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export const urlsetXml = (urls: SitemapUrl[]) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `<url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`)
    .join('\n')}\n</urlset>\n`

export const indexXml = (files: string[]) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${files
    .map((f) => `<sitemap><loc>${esc(`${SITE}/sitemaps/${f}.xml`)}</loc></sitemap>`)
    .join('\n')}\n</sitemapindex>\n`

/** Robots : tout bloqué hors production (preview, branches) ; en production, espaces privés et outils exclus. */
/** Espaces privés et outils, dans les trois langues (/x, /en/x, /ar/x). */
export const ROBOTS_DISALLOW = [
  '/admin',
  '/api/',
  '/oauth/',
  ...ROBOTS_PRIVATE_PATHS,
  ...ROBOTS_PRIVATE_PATHS.map((path) => `/en${path}`),
  ...ROBOTS_PRIVATE_PATHS.map((path) => `/ar${path}`),
]
