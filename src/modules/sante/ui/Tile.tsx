/**
 * Pictogrammes de la fiche praticien (maquette « Docteur Démo » validée par Rad, 10 déc. 2026) : trait blanc sur un carré de
 * couleur franche. Dessins et couleurs repris de la maquette.
 */
const D = {
  steth: <><path d="M6 3v6a6 6 0 0 0 12 0V3" /><path d="M12 15v2a4 4 0 0 0 8 0v-3" /><circle cx="20" cy="12" r="2" /></>,
  video: <><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10l5-3v10l-5-3" /></>,
  fee: <><circle cx="12" cy="12" r="9" /><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.4 0-2.5.8-2.5 2s1 1.6 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1 0-2-.5-2.5-1.5M12 6.5V8M12 16v1.5" /></>,
  card: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h4" /></>,
  lang: <><path d="M4 5h9M8.5 3v2M6 5c0 4 3 7 6 8M11 5c0 4-3 8-7 9" /><path d="M13 21l4-9 4 9M14.5 18h5" /></>,
  pin: <><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  shield: <><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z" /><path d="M12 8v4M12 15.5v.5" /></>,
  check: <><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z" /><path d="M9 11.5l2.2 2.2L15.2 9.5" /></>,
  patient: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /><path d="M19 3v4M17 5h4" /></>,
  refresh: <><path d="M20 12a8 8 0 1 1-2.3-5.7" /><path d="M20 4v5h-5" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  home: <path d="M4 21V8l8-5 8 5v13M9 21v-6h6v6" />,
  share: <path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6" />,
  access: <><circle cx="12" cy="4.5" r="1.5" /><path d="M7 8h10M12 8v6M9 21l3-7 3 7" /></>,
  route: <path d="M3 11l18-8-8 18-2-8z" />,
}
export type PicName = keyof typeof D
export const TONES = ['#2f6bff', '#db2777', '#0d9488', '#ea580c', '#7c3aed']

export function Pic({ name, color }: { name: PicName; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="dd-pic" style={color ? { color } : undefined}>
      {D[name]}
    </svg>
  )
}
export function Tile({ icon, tone, small }: { icon: PicName; tone: string; small?: boolean }) {
  return (
    <span className={`dd-ico${small ? ' is-sm' : ''}`} style={{ ['--t' as string]: tone }} aria-hidden="true">
      <Pic name={icon} />
    </span>
  )
}
