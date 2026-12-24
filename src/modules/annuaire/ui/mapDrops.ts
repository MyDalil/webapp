import type { Map as MLMap } from 'maplibre-gl'
import { iconMetier, iconTone } from '@/platform/ui/Icon'

/**
 * Repères de l’annuaire (24 déc. 2026, demande de Rad : « la même carte que chez praticien », avec des points de couleur) :
 * la goutte de la fiche praticien, dans la couleur et avec le pictogramme de la ligne. Goutte pleine : position exacte ;
 * goutte blanche au bord en couleur : position approximative. Dessinés dans le navigateur, aucune image demandée.
 */
/** Teintes --p1…--p8, foncées : blanc lisible dessus, la carte est toujours claire. */
export const DROP_COLORS = ['#15803d', '#1d4ed8', '#c2410c', '#6d28d9', '#be185d', '#0e7490', '#92400e', '#b91c1c'] as const
export const toneIndex = (icon: string) => Number(/--p(\d)/.exec(iconTone(icon))?.[1] ?? 1)
export const dropColor = (icon: string) => DROP_COLORS[toneIndex(icon) - 1]
export const iconOf = (p: { metier?: string; category: string }) => iconMetier(p.metier ?? p.category)
export const dropId = (icon: string, exact: boolean) => `goutte-${icon}-${exact ? 'plein' : 'clair'}`

const W = 44
const H = 54
/** Goutte : tête ronde, pointe en bas au point exact. `inner` : le dessin du pictogramme (24 × 24). */
export function dropSvg(inner: string, color: string, exact: boolean, scale = 2): string {
  const ink = exact ? '#fff' : color
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * scale}" height="${H * scale}" viewBox="0 0 ${W} ${H}"><ellipse cx="22" cy="50" rx="8" ry="2.6" fill="#0a1a12" opacity=".22"/><path d="M22 50C16 42 4 33 4 21a18 18 0 1 1 36 0c0 12-12 21-18 29Z" fill="${exact ? color : '#fff'}" stroke="${exact ? '#fff' : color}" stroke-width="2.5"${exact ? '' : ' stroke-dasharray="4 3"'}/><g transform="translate(12 11) scale(.8333)" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`
}

/** Ajoute à la carte les gouttes demandées ; `glyphs` : dessins des pictogrammes, déjà rendus dans la page. */
export async function addDrops(m: MLMap, glyphs: Map<string, string>): Promise<void> {
  await Promise.all(
    [...glyphs].flatMap(([icon, inner]) =>
      [true, false].map(async (exact) => {
        const id = dropId(icon, exact)
        if (m.hasImage(id)) return
        const img = new Image(W * 2, H * 2)
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(dropSvg(inner, dropColor(icon), exact))}`
        await img.decode()
        if (!m.hasImage(id)) m.addImage(id, img, { pixelRatio: 2 })
      }),
    ),
  )
}

type At = { pos: [number, number] | null }
export const kmOf = (a: [number, number], b: [number, number]) => 111.32 * Math.hypot(a[0] - b[0], Math.cos((a[0] * Math.PI) / 180) * (a[1] - b[1]))
/**
 * Où ouvrir la carte d’une liste : au niveau des rues, dans le quartier le plus fourni du début de la liste. Pas de quartier assez fourni : null, la carte montre toute la liste.
 */
export function densest(list: At[]): { center: [number, number]; zoom: number } | null {
  const all = list.flatMap((p) => (p.pos ? [p.pos] : [])).slice(0, 400)
  // D’abord les adresses du début de la liste, celles que l’on lit : la liste commence par Alger, la carte aussi.
  return around(all.slice(0, 60)) ?? around(all)
}
function around(pts: [number, number][]): { center: [number, number]; zoom: number } | null {
  for (const [radius, min, zoom] of [[1.2, 4, 14], [5, 4, 12]] as const) {
    let best: { at: [number, number]; n: number } | null = null
    for (const a of pts) {
      const n = pts.reduce((t, b) => t + Number(kmOf(a, b) <= radius), 0)
      if (n >= min && (!best || n > best.n)) best = { at: a, n }
    }
    if (best) return { center: [best.at[1], best.at[0]], zoom }
  }
  return null
}
