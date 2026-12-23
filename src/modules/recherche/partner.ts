import { adForbidden } from '@/platform/referentiel/conformite'

/**
 * Classement « Partenaire » — règle pure, testée : à pertinence égale (même clé de rang), les fiches au plan payant
 * passent devant, sans jamais dépasser une fiche plus pertinente. L’ordre relatif est conservé sinon (tri stable).
 * Santé et droit : ni rang ni mention « Partenaire » (publicité interdite à ces professions).
 */
export const PARTNER_TYPES: Record<string, 'places' | 'practitioners' | 'providers' | undefined> = { adresse: 'places', praticien: 'practitioners', prestataire: 'providers' }

export function partnerTarget(h: { type: string; subtitle?: string | null }) {
  const c = PARTNER_TYPES[h.type]
  return c && !adForbidden(c, h.subtitle?.split(' · ')[0]) ? c : undefined
}

export function partnerFirst<T>(sorted: T[], isPartner: (h: T) => boolean, rank: (h: T) => string): T[] {
  const out: T[] = []
  let i = 0
  while (i < sorted.length) {
    let j = i
    const k = rank(sorted[i])
    while (j < sorted.length && rank(sorted[j]) === k) j++
    const block = sorted.slice(i, j)
    out.push(...block.filter(isPartner), ...block.filter((h) => !isPartner(h)))
    i = j
  }
  return out
}
