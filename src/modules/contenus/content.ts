import 'server-only'
import { payload } from '@/platform/http'
import { referenceSync } from '@/platform/data/store'
import routes from './routes.json'
import shell from './shell.json'

export type Node = string | number | null | ['el', string, Record<string, unknown>, Node[]] | ['link', Record<string, unknown>, Node[]] | ['client', string, Record<string, unknown>]

export type PageContent = { content: Node[] }

/** Copies de secours du code ; la source de vérité est Neon (`reference-data` : contenus.routes, contenus.shell). */
export const ROUTES = referenceSync<string[]>('contenus.routes', routes as string[])
type Shell = { header: Node; footer: Node }
export const SHELL: Shell = shell as Shell
/** En-tête et pied de page : Neon d'abord, copie du code sinon. */
export const shellNow = (): Shell => referenceSync<Shell>('contenus.shell', SHELL)

const fileFor = (route: string) => (route === '/' ? 'index' : route.replace(/^\//, '').replace(/\//g, '__'))

/** Page publiée dans Neon (collection `pages`), sinon copie du code. Une base absente ou lente ne casse jamais la page. */
export async function getPage(route: string): Promise<PageContent | null> {
  if (!ROUTES.includes(route)) return null
  try {
    const p = await payload()
    const { docs } = await p.find({ collection: 'pages' as never, overrideAccess: true, depth: 0, limit: 1, pagination: false, select: { contenu: true } as never, where: { and: [{ route: { equals: route } }, { _status: { equals: 'published' } }] } as never })
    const contenu = (docs[0] as unknown as { contenu?: unknown } | undefined)?.contenu
    if (Array.isArray(contenu)) return { content: contenu as Node[] }
  } catch {
    /* base indisponible : copie du code */
  }
  const mod = await import(`./pages/${fileFor(route)}.json`)
  return mod.default as PageContent
}

/** Titre de la page : premier h1 du contenu. */
export function firstHeading(nodes: Node[]): string | null {
  for (const n of nodes) {
    if (!Array.isArray(n)) continue
    if (n[0] === 'el') {
      if (n[1] === 'h1') return textOf(n[3])
      const inner = firstHeading(n[3])
      if (inner) return inner
    } else if (n[0] === 'link') {
      const inner = firstHeading(n[2])
      if (inner) return inner
    }
  }
  return null
}

export function textOf(nodes: Node[]): string {
  return nodes
    .map((n) => (typeof n === 'string' || typeof n === 'number' ? String(n) : Array.isArray(n) ? (n[0] === 'el' ? textOf(n[3]) : n[0] === 'link' ? textOf(n[2]) : '') : ''))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Premier paragraphe utile, pour la meta description. */
export function firstParagraph(nodes: Node[]): string | null {
  for (const n of nodes) {
    if (!Array.isArray(n)) continue
    if (n[0] === 'el') {
      if (n[1] === 'p') {
        const t = textOf(n[3])
        if (t.length > 40) return t.slice(0, 180)
      }
      const inner = firstParagraph(n[3])
      if (inner) return inner
    }
  }
  return null
}
