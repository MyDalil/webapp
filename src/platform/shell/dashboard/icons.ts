import { L } from './textCore'

/** Pictogrammes des maquettes des tableaux de bord (11 déc. 2026), tracés 24 × 24. */
export const I = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  cal: 'M3 8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM3 10h18M8 3v4M16 3v4',
  sante: 'M12 21s-8-4.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.5-8 11-8 11ZM8 12h2l1-2 2 4 1-2h2',
  services: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6Z',
  annonces: 'M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9ZM7.5 6v3',
  musulmane: 'M12 2c2 2 4 3 4 6H8c0-3 2-4 4-6ZM6 8h12v13H6zM3 21h18M10 21v-5a2 2 0 0 1 4 0v5',
  decouvrir: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM15.5 8.5l-2 5-5 2 2-5 5-2Z',
  vivre: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z',
  pro: 'M4 7h16v13H4zM9 7V4h6v3',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-3.5-3.5',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z',
  tool: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6Z',
  inbox: 'M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6z',
  card: 'M4 4h16v16H4zM8 9h8M8 13h8M8 17h5',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  star: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2',
  rocket: 'M5 19l3-1 8-8a4 4 0 0 0-5-5l-8 8-1 3zM14 6l4 4M5 19l-1 1',
  cam: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z',
  plus: 'M12 6v12M6 12h12',
  gear: 'M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915',
  back: 'M19 12H5M11 6l-6 6 6 6',
  chev: 'm9 6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  x: 'M6 6l12 12M18 6 6 18',
  check: 'm5 12 5 5 9-10',
  send: 'm4 12 16-8-6 16-2-6z',
  pin: 'M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12Z',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9',
} as const

/** Rubriques : couleurs vives et teintes des maquettes. */
export const RUBRIC = {
  sante: { color: '#2F6BFF', tint: 'var(--sante)', label: L('Santé') },
  services: { color: '#7C3AED', tint: 'var(--services)', label: L('Services') },
  annonces: { color: '#DB2777', tint: 'var(--annonces)', label: L('Annonces') },
  musulmane: { color: '#0F9D58', tint: 'var(--musulmane)', label: L('Vie musulmane') },
  decouvrir: { color: '#EA580C', tint: 'var(--decouvrir)', label: L('Découvrir') },
  vivre: { color: '#CA8A04', tint: 'var(--pratique)', label: L('Vie pratique') },
} as const
export type RubricKey = keyof typeof RUBRIC

/** Pastilles d’état des maquettes (fond, texte). */
export const ST = {
  blue: ['var(--sante)', '#1a4fd6'],
  violet: ['var(--services)', '#5b21b6'],
  pink: ['var(--annonces)', '#a3195b'],
  green: ['var(--musulmane)', '#0b6b3c'],
  wait: ['#fff1d6', '#8a4b06'],
  grey: ['#eef2ef', '#5d6a64'],
  red: ['#fdecea', '#b42318'],
} as const
export type Tone = keyof typeof ST
