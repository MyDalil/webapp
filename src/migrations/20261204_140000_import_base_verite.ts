import fs from 'node:fs'
import path from 'node:path'
import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import { deferred } from '@/platform/deferredData'

/**
 * Neon = base de vérité (4 déc. 2026, décision de Rad) : copie à l'identique, dans la base, des textes des pages et des
 * référentiels jusqu'ici lus dans des fichiers du code. Publiés d'emblée ; idempotente (une clé ou une page déjà en
 * base n'est jamais écrasée : la base garde la main). Les fichiers du code restent comme copie de secours.
 */
const ROOT = process.cwd()
const read = (rel: string) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) as unknown
const fileFor = (route: string) => (route === '/' ? 'index' : route.replace(/^\//, '').replace(/\//g, '__'))

const REFERENCES: { cle: string; libelle: string; fichier: string }[] = [
  { cle: 'communes', libelle: 'Communes d’Algérie (Wikidata, CC0)', fichier: 'src/platform/referentiel/communes.json' },
  { cle: 'contenus.routes', libelle: 'Liste des pages éditoriales', fichier: 'src/modules/contenus/routes.json' },
  { cle: 'contenus.shell', libelle: 'En-tête et pied de page', fichier: 'src/modules/contenus/shell.json' },
  { cle: 'annuaire.listings', libelle: 'Fiches d’exemple de la maquette (photos de catégories et de villes)', fichier: 'src/modules/annuaire/listings.json' },
  { cle: 'referentiel.photos-sources', libelle: 'Sources des photos libres', fichier: 'src/platform/referentiel/photos-sources.json' },
]

const firstH1 = (nodes: unknown): string | null => {
  if (!Array.isArray(nodes)) return null
  for (const n of nodes) {
    if (!Array.isArray(n)) continue
    if (n[0] === 'el' && n[1] === 'h1') return JSON.stringify(n[3]).replace(/<[^>]+>|\["el"[^\]]*\]|[[\]"{}]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || null
    const inner = firstH1(n[0] === 'el' ? n[3] : n[0] === 'link' ? n[2] : null)
    if (inner) return inner
  }
  return null
}

export const up = deferred(
  '20261204_140000_import_base_verite',
  async ({ payload, req }: MigrateUpArgs): Promise<void> => {
    const base = { req, overrideAccess: true, depth: 0 } as const
    let refs = 0
    for (const r of REFERENCES) {
      if (!fs.existsSync(path.join(ROOT, r.fichier))) continue
      const exists = await payload.count({ collection: 'reference-data' as never, ...base, where: { cle: { equals: r.cle } } as never })
      if (exists.totalDocs) continue
      await payload.create({ collection: 'reference-data' as never, ...base, data: { cle: r.cle, libelle: r.libelle, donnees: read(r.fichier), _status: 'published' } as never })
      refs++
    }
    const routes = read('src/modules/contenus/routes.json') as string[]
    let pages = 0
    for (const route of routes) {
      const file = `src/modules/contenus/pages/${fileFor(route)}.json`
      if (!fs.existsSync(path.join(ROOT, file))) continue
      const exists = await payload.count({ collection: 'pages' as never, ...base, where: { route: { equals: route } } as never })
      if (exists.totalDocs) continue
      const contenu = (read(file) as { content?: unknown }).content
      if (!Array.isArray(contenu)) continue
      await payload.create({ collection: 'pages' as never, ...base, data: { route, titre: firstH1(contenu), contenu, _status: 'published' } as never })
      pages++
    }
    payload.logger.info(`Base de vérité : ${refs} référentiel(s) et ${pages} page(s) copiés dans Neon.`)
  },
  { reindex: false },
)

export async function down({ payload }: MigrateDownArgs): Promise<void> {
  payload.logger.warn('Base de vérité : données gardées (les fichiers du code restent la copie de secours).')
}
