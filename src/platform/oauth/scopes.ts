import type { ActionDef } from '@/platform/actions/types'

/** Le périmètre générique reste accepté des anciens clients. Aucun formulaire ne peut l’accorder. */
export const SCOPE = 'mcp'
export const profiles = [
  { scope: 'mcp:read', label: 'Lecture seule', detail: 'Consulter le guide et les indicateurs du site.' },
  { scope: 'mcp:draft', label: 'Brouillons', detail: 'Lire, créer des adresses et corriger des brouillons.' },
  { scope: 'mcp:publish', label: 'Publication de fiches', detail: 'Préparer des brouillons et publier des fiches sans autre confirmation.' },
  { scope: 'mcp:dev', label: 'Développement', detail: 'Prendre et suivre les demandes approuvées, livrer une proposition de code ou signaler un blocage. Aucun droit de publication.' },
  { scope: 'mcp:full', label: 'Pilotage complet', detail: 'Autoriser aussi le développement, les comptes et l’arrêt du site sans autre confirmation.' },
] as const
export type Profile = (typeof profiles)[number]['scope']
export type Scope = Profile | typeof SCOPE
export const scopes: Scope[] = [SCOPE, ...profiles.map((p) => p.scope)]
export function isScope(value: unknown): value is Scope {
  return scopes.some((s) => s === value)
}

/** Conserve les plafonds distincts. Un client de développement ne reçoit aucun accès éditorial. */
export function requestedScope(raw?: string): string | null {
  if (!raw?.trim()) return SCOPE
  const asked = raw.trim().split(/\s+/)
  if (!asked.every(isScope)) return null
  const editorial = (['mcp:read', 'mcp:draft', 'mcp:publish', 'mcp:full'] as const).filter((s) => asked.includes(s)).at(-1)
  return [editorial, asked.includes('mcp:dev') ? 'mcp:dev' : null].filter(Boolean).join(' ') || SCOPE
}

export function choices(role: string, requested: string) {
  const owner = role === 'admin' || role === 'patron'
  if (!owner && role !== 'editor') return []
  const asked = requested.split(' ')
  const full = requested === SCOPE || asked.includes('mcp:full')
  const publish = full || asked.includes('mcp:publish')
  const draft = publish || asked.includes('mcp:draft')
  const available: Record<Profile, boolean> = {
    'mcp:read': draft || asked.includes('mcp:read'),
    'mcp:draft': draft,
    'mcp:publish': owner && publish,
    'mcp:dev': owner && (full || asked.includes('mcp:dev')),
    'mcp:full': owner && full,
  }
  return profiles.filter((p) => available[p.scope])
}

export function chosenScope(role: string, requested: string, selected?: string): Profile | undefined {
  return choices(role, requested).find((p) => p.scope === selected)?.scope
}

// Plusieurs outils marqués readOnly modifient le fil ou délèguent un ordre à un autre agent.
// Pour les profils restreints, seules les lectures de pilotage examinées ici sont accessibles.
const reports = new Set(['etat_du_site', 'bilan_du_jour', 'tableau_de_bord', 'rapport_de_la_semaine', 'rapport_visibilite'])
const drafts = new Set(['creer_brouillon_lieu', 'modifier_brouillon'])
const developmentWrites = new Set(['reserver_ticket_dev', 'prendre_demande_dev', 'livrer_demande_dev', 'signaler_blocage_dev', 'suivre_livraisons_dev'])
const requiresNewGrant = new Set(['reserver_ticket_dev', 'reprendre_demande_dev', 'signaler_blocage_dev', 'suivre_livraisons_dev'])

export function mcpAllows(action: Pick<ActionDef, 'name' | 'access' | 'readOnly'>, owner: boolean, scope?: Scope) {
  if (action.name === 'mes_connexions_mcp' || action.name === 'couper_connexion_mcp') return false
  if (!owner && action.access === 'admin') return false
  if (scope === SCOPE && requiresNewGrant.has(action.name)) return false
  if (scope === 'mcp:dev') return owner && (action.name === 'demandes_developpement' || developmentWrites.has(action.name))
  if (scope === undefined || scope === SCOPE || (scope === 'mcp:full' && owner)) return true
  if (action.readOnly) return action.access === 'public' || reports.has(action.name)
  if (scope === 'mcp:read') return false
  if (drafts.has(action.name)) return true
  return owner && scope === 'mcp:publish' && action.name === 'publier_fiche'
}

export function mcpConfirmed(name: string, owner: boolean, scope?: Scope) {
  return owner && (!scope || (scope === SCOPE && !requiresNewGrant.has(name)) || scope === 'mcp:full' ||
    (scope === 'mcp:publish' && name === 'publier_fiche') ||
    (scope === 'mcp:dev' && developmentWrites.has(name)))
}
