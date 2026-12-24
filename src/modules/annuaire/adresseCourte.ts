/** Lettres et chiffres seuls, sans accents : pour comparer un nom et le début d’une adresse. */
const signe = (c: string) => c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/**
 * Adresse telle qu’on la lit dans une liste (24 déc. 2026) : sans numéro de téléphone (règle des coordonnées), sans code de carte
 * illisible (« QF22+MG »), sans le nom du lieu répété au début (« Cabinet vétérinaire samovet Baraki » → « Baraki »).
 */
export function adresseCourte(adresse: string, nom: string): string {
  let a = adresse
    .replace(/(?:\+213|\b0)[\s.-]?\d(?:[\s.-]?\d){7,8}\b/g, ' ')
    .replace(/(?<![\p{L}\p{N}])[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}(?![\p{L}\p{N}])/giu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s,;:–-]+/, '')
    .trim()
  const but = signe(nom)
  if (but.length >= 5 && signe(a).startsWith(but)) {
    let i = 0
    for (let vu = ''; i < a.length && vu.length < but.length; i++) vu += signe(a[i])
    a = a.slice(i).replace(/^[\s,;:.)–-]+/, '')
  }
  return a.trim()
}
