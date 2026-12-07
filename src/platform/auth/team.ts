import { isOwnerRole } from '@/platform/access'

/** Rôles d’un compte d’équipe, du plus large au plus étroit. */
export const TEAM_ROLES = ['patron', 'admin', 'editor', 'conseiller'] as const
export const ROLE_NAME: Record<string, string> = { patron: 'patron', admin: 'administrateur', editor: 'rédacteur', conseiller: 'conseiller' }

type Account = { id: number; role?: string | null }

/**
 * Garde-fous d’un retrait de compte (7 déc. 2026). Raison en clair si le retrait est refusé, sinon null. Testé.
 * - jamais son propre compte (on ne s’enferme pas dehors) ;
 * - jamais le dernier propriétaire (patron ou admin) : le site resterait sans administrateur.
 */
export function evictionBlock(target: Account, me: number, owners: number): string | null {
  if (target.id === me) return 'Vous ne pouvez pas retirer votre propre compte. Demandez à l’autre administrateur.'
  if (isOwnerRole(target.role) && owners <= 1) return 'C’est le dernier administrateur : nommez-en un autre avant.'
  return null
}

/** Même garde pour un changement de rôle : le dernier propriétaire ne perd pas son rôle. */
export function demotionBlock(target: Account, role: string | undefined, owners: number): string | null {
  if (!role || isOwnerRole(role) || !isOwnerRole(target.role)) return null
  return owners <= 1 ? 'C’est le dernier administrateur : nommez-en un autre avant.' : null
}
