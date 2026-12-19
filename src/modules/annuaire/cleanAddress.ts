/**
 * Adresse importée sans information (19 déc. 2026, audit Muse : « anywhere ») : vide plutôt qu’un faux repère.
 * Vide si l’adresse n’est qu’un mot de remplissage, le pays, ou le nom de la ville ou de la wilaya déjà affichés.
 * Toute vraie indication (rue, route « RN 5 », cité, numéro) est gardée telle quelle.
 */
const FILLER = new Set(['anywhere', 'n/a', 'na', 'none', 'null', 'unknown', 'inconnu', 'inconnue', 'aucun', 'aucune', 'sans adresse', 'no address', 'adresse', 'address', 'algerie', 'algeria', 'dz', 'الجزائر'])
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[.,;:،\s-]+/g, ' ').trim()

export function cleanAddress(address: string | null | undefined, ...known: (string | null | undefined)[]): string | null {
  const a = (address ?? '').replace(/\s+/g, ' ').trim()
  if (!a) return null
  const n = norm(a)
  if (!n || FILLER.has(n) || /^[\s\-.,]+$/.test(a)) return null
  if (known.some((k) => k && norm(k) === n)) return null
  return a
}
