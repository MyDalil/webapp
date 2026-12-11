import type { CollectionConfig, GlobalConfig } from 'payload'

/**
 * Menu de /admin rangé par catégories (7 déc. 2026, demande de Rad) : une seule carte, ici, pour tout le menu et
 * les cases du tableau de bord. Ordre des catégories = ordre d’affichage ; dans une catégorie, ordre des écrans.
 * Les métiers gardent leur `admin.group` d’origine dans leurs fichiers ; cette carte le remplace à l’assemblage.
 * `adminNav.test.ts` vérifie que chaque collection et chaque réglage global y figure une fois.
 */
export const ADMIN_NAV: readonly { group: string; slugs: readonly string[] }[] = [
  { group: 'Annuaire', slugs: ['places', 'signalements', 'events', 'featured-destination'] },
  { group: 'Santé', slugs: ['practitioners', 'appointments'] },
  { group: 'Services', slugs: ['providers', 'missions', 'mission-messages', 'provider-reviews', 'provider-documents'] },
  { group: 'Annonces', slugs: ['classifieds', 'classified-messages'] },
  { group: 'Accompagnement', slugs: ['demandes-accompagnement', 'packs', 'accompagnement'] },
  { group: 'Contenus', slugs: ['procedures', 'representations', 'platforms', 'pages', 'faqs', 'moments', 'media', 'translations'] },
  { group: 'Membres et messages', slugs: ['members', 'submissions', 'fiche-messages', 'contribution-photos', 'visitor-sessions'] },
  { group: 'Professionnels', slugs: ['subscriptions', 'claims', 'claim-documents', 'leads', 'sponsorships', 'payments', 'pricing'] },
  { group: 'Communication', slugs: ['campaigns', 'subscribers', 'telegram-posts', 'rappels', 'bot-sessions'] },
  { group: 'Pilotage', slugs: ['depenses', 'ai-usage', 'metrics-daily', 'demandes-dev', 'savoir-faire', 'work-threads'] },
  { group: 'Système', slugs: ['users', 'controls', 'error-logs', 'task-runs', 'email-deliveries', 'audit-log', 'confirmations', 'reference-data'] },
]

const POSITION = new Map(ADMIN_NAV.flatMap((s, i) => s.slugs.map((slug, j) => [slug, { group: s.group, rank: i * 100 + j }] as const)))

/** Catégorie et rang d’un écran ; un écran absent de la carte va en fin de menu, dans sa catégorie d’origine. */
export const navPlace = (slug: string) => POSITION.get(slug)

function place<T extends CollectionConfig | GlobalConfig>(items: T[]): T[] {
  return items
    .map((c, i) => ({ c, i, p: POSITION.get(c.slug) }))
    .sort((a, b) => (a.p?.rank ?? 10_000 + a.i) - (b.p?.rank ?? 10_000 + b.i))
    .map(({ c, p }) => (p && c.admin?.group !== false ? { ...c, admin: { ...c.admin, group: p.group } } : c))
}

/** Collections dans l’ordre du menu, chacune dans sa catégorie (Payload affiche les catégories dans l’ordre de rencontre). */
export const arrangeCollections = (items: CollectionConfig[]) => place(items)
/** Réglages globaux rangés dans les mêmes catégories (affichés après les collections de leur catégorie). */
export const arrangeGlobals = (items: GlobalConfig[]) => place(items)
