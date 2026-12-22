/** Motif écrit par la migration `20261219_101000_doublons_proches` dans les notes d’une fiche en double mise de côté. */
export const DUPLICATE_NOTE = 'Doublon mis de côté le '

/** Slug de la fiche gardée, lu dans les notes d’une fiche mise de côté ; null pour toute autre fiche. */
export function keptSlug(notes?: string | null): string | null {
  if (!notes?.startsWith(DUPLICATE_NOTE)) return null
  return /^[^·]*? : garde \/adresses\/([a-z0-9-]+)(?: ·|$)/.exec(notes)?.[1] ?? null
}
