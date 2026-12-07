/**
 * Identifiants d’action déjà portés par une ligne du journal, dans ce processus.
 * `audit-log.actionId` est unique : un identifiant d’action relie une seule ligne.
 * Une action passe souvent par plusieurs requêtes Payload (contexte d’action, `staffReq`, hooks) ;
 * chacune peut détenir le même identifiant réservé. Ce registre dit qui l’a déjà pris.
 * Sans dépendance : lu par le journal et par l’exécuteur des actions.
 */
const MAX = 2000
const used = new Map<string, true>()

export function markAudited(id: string): void {
  used.delete(id)
  used.set(id, true)
  if (used.size > MAX) used.delete(used.keys().next().value as string)
}

export const wasAudited = (id: string | undefined): boolean => !!id && used.has(id)
