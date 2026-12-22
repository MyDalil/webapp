/**
 * Numéros de téléphone publiés par des sources ouvertes (OpenStreetMap, Overture).
 * Un numéro court (17, 1055, 14…) ne s’appelle jamais avec l’indicatif : « +213 17 » ne joint personne.
 */

/** Numéro court écrit avec l’indicatif (« +213 17 ») → numéro à composer (« 17 »). Tout autre numéro ressort identique. */
export const shortNumber = (phone: string): string => /^\s*(?:\+|00)213[\s.-]*(\d{2,4})\s*$/.exec(phone)?.[1] ?? phone

/**
 * Numéro à composer (lien « Appeler ») : le premier d’une liste (« 021 … / 023 … », « … Fax … »), sans « (0) » après
 * l’indicatif, « 00213 » écrit « +213 ». Null si rien n’est appelable.
 */
export function dialNumber(phone?: string | null): string | null {
  if (!phone) return null
  let s = shortNumber(phone).replace(/\(\s*(?:\+|00)?\s*213\s*\)/, '+213').replace(/^\+?\(213-/, '+213 (').replace(/\(0\)/g, '')
  s = s.split(/\s*(?:\/|;|,|\*|---| - | \. |\bfax\b|\bou\b)\s*/i).find((x) => /\d{2}/.test(x)) ?? ''
  // Deux numéros collés par une espace (« +213662897929 +21327904211 ») : le premier.
  s = s.replace(/(\d)\s+\+.*$/, '$1')
  let d = s.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '').replace(/^00/, '+')
  if (/^213\d{8,9}$/.test(d)) d = `+${d}`
  d = d.replace(/^\+2130/, '+213')
  return d.replace(/\D/g, '').length >= 2 ? d : null
}
