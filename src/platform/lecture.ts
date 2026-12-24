import { revalidateTag, unstable_cache } from 'next/cache'

/**
 * Lecture partagée (24 déc. 2026) : une même lecture de la base sert toutes les pages, les trois langues et les mises en ligne
 * suivantes. Avant : le même compteur relu 274 fois par mise en ligne, 105 Mo sortis de Neon à chaque envoi (offre gratuite : 5 Go par mois).
 * - `DALIL_DATA_VERSION` (dernière migration, `next.config.ts`) : une migration de données rend l’ancienne lecture caduque.
 * - Une publication la vide par étiquette (`oublier`).
 * - La fonction gardée lève son erreur : une base coupée ne laisse jamais une liste vide en mémoire, l’ancienne page reste en ligne.
 */
export function partagee<A extends unknown[], R>(lire: (...a: A) => Promise<R>, cle: string, etiquettes: (...a: A) => string[]): (...a: A) => Promise<R> {
  const version = process.env.DALIL_DATA_VERSION ?? 'locale'
  return (...a) => unstable_cache(lire, [cle, version], { tags: etiquettes(...a), revalidate: 2592000 })(...a)
}

export function oublier(etiquettes: string[]) {
  for (const e of new Set(etiquettes)) revalidateTag(e, { expire: 0 })
}
