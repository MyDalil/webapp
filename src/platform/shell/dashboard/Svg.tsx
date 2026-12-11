import { I } from './icons'

/** Flèches de sens de lecture (chevron, retour, mois précédent) : retournées en arabe (`[dir="rtl"] .db-dir`, règle du site). */
const DIRECTIONAL = new Set<string>([I.chev, I.back, 'm15 6-6 6 6 6'])

/** Pictogramme à un seul tracé (maquettes des tableaux de bord). Style en ligne : la règle globale `svg` du site ne l’écrase pas. */
export function Svg({ d, size = 16, stroke = 'currentColor', width = 1.8, className }: { d: string; size?: number; stroke?: string; width?: number; className?: string }) {
  const cls = [className, DIRECTIONAL.has(d) ? 'db-dir' : ''].filter(Boolean).join(' ') || undefined
  return (
    <svg className={cls} width={size} height={size} viewBox="0 0 24 24" style={{ width: size, height: size, flex: 'none', fill: 'none', stroke, strokeWidth: width, strokeLinecap: 'round', strokeLinejoin: 'round' }} aria-hidden="true">
      <path d={d} />
    </svg>
  )
}
