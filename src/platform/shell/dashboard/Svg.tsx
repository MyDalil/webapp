/** Pictogramme à un seul tracé (maquettes des tableaux de bord). Style en ligne : la règle globale `svg` du site ne l’écrase pas. */
export function Svg({ d, size = 16, stroke = 'currentColor', width = 1.8, className }: { d: string; size?: number; stroke?: string; width?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" style={{ width: size, height: size, flex: 'none', fill: 'none', stroke, strokeWidth: width, strokeLinecap: 'round', strokeLinejoin: 'round' }} aria-hidden="true">
      <path d={d} />
    </svg>
  )
}
