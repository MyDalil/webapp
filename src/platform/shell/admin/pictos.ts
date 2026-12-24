/**
 * Pictogrammes de /admin (9 déc. 2026, choix de Rad : « Style A, traits fins gris »).
 * Une seule carte : un dessin par écran du menu (slug de `ADMIN_NAV`), par catégorie et par outil de l’équipe.
 * Rendu en CSS seul (masque SVG, couleur du thème) : aucun script, aucune bibliothèque, gris en clair comme en sombre,
 * vert sur l’écran actif. Décoratifs : le libellé reste le seul texte lu par les lecteurs d’écran.
 * Tracés 24 × 24 inspirés de Lucide (licence ISC).
 */
const FILE = '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/><path d="M14 3v6h6"/>'
const FILE_TEXT = `${FILE}<path d="M8 13h8M8 17h5"/>`
const MESSAGE = '<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/>'
const CALENDAR = '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'
const BRIEFCASE = '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>'
const TAG = '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/>'
const LIFEBUOY = '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M5.6 5.6l3.6 3.6M14.8 14.8l3.6 3.6M14.8 9.2l3.6-3.6M5.6 18.4l3.6-3.6"/>'
const USERS = '<circle cx="9" cy="8" r="3.5"/><path d="M2 21a7 7 0 0 1 14 0M16 4.5a3.5 3.5 0 0 1 0 7M22 21a7 7 0 0 0-4-6.3"/>'
const MEGAPHONE = '<path d="M3 11v3a1 1 0 0 0 1 1h3l7 4V6l-7 4H4a1 1 0 0 0-1 1Z"/><path d="M18 9a4 4 0 0 1 0 6"/>'
const CHART = '<path d="M3 3v18h18"/><path d="M8 17v-5M13 17V8M18 17v-6"/>'
const SLIDERS = '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>'
const MAIL = '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'
const SHIELD_CHECK = '<path d="M12 3L5 6v6c0 4.2 3 7.6 7 9 4-1.4 7-4.8 7-9V6Z"/><path d="M9 12l2 2 4-4"/>'
const STAR = '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3l-5.5 2.9 1-6.2L3 9.6l6.2-.9Z"/>'

/** Un dessin par écran du menu (collections et réglages globaux). `pictos.test.ts` vérifie que la carte est complète. */
export const PICTOS: Record<string, string> = {
  // Annuaire
  places: '<path d="M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  signalements: '<path d="M4 22V4M4 4h12l-2 4 2 4H4"/>',
  events: CALENDAR,
  'featured-destination': STAR,
  // Santé
  practitioners: '<path d="M5 3v6a5 5 0 0 0 10 0V3"/><path d="M10 14v2a5 5 0 0 0 10 0v-3"/><circle cx="20" cy="11" r="2"/>',
  appointments: `${CALENDAR}<path d="M9 15l2 2 4-4"/>`,
  // Services
  providers: BRIEFCASE,
  missions: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h4"/>',
  'mission-messages': MESSAGE,
  'provider-reviews': `${MESSAGE}<path d="M12 6.5l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3Z"/>`,
  'provider-documents': FILE_TEXT,
  // Annonces
  classifieds: TAG,
  'classified-messages': MESSAGE,
  'fiche-messages': MESSAGE,
  // Accompagnement
  'demandes-accompagnement': LIFEBUOY,
  packs: '<path d="M21 8l-9-5-9 5v8l9 5 9-5Z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  accompagnement: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5Z"/>',
  // Contenus
  procedures: `${FILE}<path d="M9 15l2 2 4-4"/>`,
  representations: '<path d="M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M2 10l10-6 10 6Z"/>',
  platforms: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18"/>',
  pages: FILE,
  faqs: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8M12 17h.01"/>',
  moments: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="M19 16v5M16.5 18.5h5"/>',
  media: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  translations: '<path d="M4 5h8M8 3v2M6 5c0 4 3 7 6 8M10 5c0 4-3 7-6 8"/><path d="M13 21l4-9 4 9M14.5 18h5"/>',
  // Membres et messages
  members: USERS,
  submissions: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6Z"/>',
  'contribution-photos': '<path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.5"/>',
  'visitor-sessions': '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  // Professionnels
  subscriptions: '<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>',
  claims: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
  'claim-documents': FILE_TEXT,
  leads: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  sponsorships: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  payments: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  pricing: '<circle cx="9" cy="9" r="6"/><path d="M18.1 10.4a6 6 0 1 1-7.7 7.7"/>',
  // Communication
  campaigns: '<path d="M22 2l-7 20-4-9-9-4Z"/><path d="M22 2L11 13"/>',
  subscribers: MAIL,
  'telegram-posts': MEGAPHONE,
  rappels: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  'bot-sessions': '<path d="M12 8V4H8"/><rect x="4" y="8" width="16" height="12" rx="2"/><path d="M2 14h2M20 14h2M9 13v2M15 13v2"/>',
  // Pilotage
  depenses: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V5"/><path d="M17 14h.01"/>',
  'ai-usage': '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  'metrics-daily': CHART,
  'demandes-dev': '<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>',
  'savoir-faire': '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  'work-threads': '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  // Système
  users: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  controls: SLIDERS,
  'error-logs': '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
  'task-runs': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  'email-deliveries': `${MAIL}<path d="M15 17l2 2 4-4"/>`,
  'audit-log': '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>',
  confirmations: SHIELD_CHECK,
  'reference-data': '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
}

/** Un dessin par catégorie du menu (titres de groupe). */
export const GROUP_PICTOS: Record<string, string> = {
  Annuaire: '<path d="M9 3L3 6v15l6-3 6 3 6-3V3l-6 3Z"/><path d="M9 3v15M15 6v15"/>',
  Santé: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/>',
  Services: BRIEFCASE,
  Annonces: TAG,
  Accompagnement: LIFEBUOY,
  Contenus: FILE_TEXT,
  'Membres et messages': USERS,
  Professionnels: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
  Communication: MEGAPHONE,
  Pilotage: CHART,
  Système: SLIDERS,
}

/** Outils de l’équipe (liens sous le menu, cases d’action de l’accueil). */
export const TOOL_PICTOS: Record<string, string> = {
  validation: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  import: '<path d="M12 3v12M7 10l5 5 5-5M4 19h16"/>',
  rubriques: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  controle: SHIELD_CHECK,
  acces: PICTOS.claims,
  aide: PICTOS.faqs,
}

/** Masque CSS d’un tracé : trait fin (1,5), extrémités arrondies, couleur fournie par `background-color`. */
export const maskUrl = (inner: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`,
  )}")`

const rule = (selector: string, inner: string) => `${selector}{-webkit-mask-image:${maskUrl(inner)};mask-image:${maskUrl(inner)}}`

/** Feuille de style complète des pictogrammes (injectée une fois, dans le menu présent sur chaque écran de /admin). */
export function pictoCss(): string {
  const base = [
    // Forme commune : 16 px, gris du thème, vert sur l’écran actif.
    '.nav__link{display:flex;align-items:center;gap:10px}',
    '.nav__link[id^="nav-"]::before,.nav-group__label::before,[data-picto]::before{content:"";flex:none;width:16px;height:16px;background-color:var(--theme-elevation-450);-webkit-mask:center/contain no-repeat;mask:center/contain no-repeat}',
    'div.nav__link[id^="nav-"]::before{background-color:var(--dl-g)}',
    '.nav-group__label{display:flex;align-items:center;gap:8px}',
    '[data-picto]{display:flex;align-items:center;gap:8px}',
  ]
  const nav = Object.entries(PICTOS).map(([slug, d]) => rule(`#nav-${slug}::before,#nav-global-${slug}::before,[data-picto="${slug}"]::before`, d))
  const groups = Object.entries(GROUP_PICTOS).map(([g, d]) => rule(`[id="nav-group-${g}"]>.nav-group__toggle .nav-group__label::before`, d))
  const tools = Object.entries(TOOL_PICTOS).map(([k, d]) => rule(`[data-picto="${k}"]::before`, d))
  return [...base, ...nav, ...groups, ...tools].join('')
}
