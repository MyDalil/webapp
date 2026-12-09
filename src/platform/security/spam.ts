/**
 * Signaux d’envoi automatique, sans service tiers.
 * Vague observée en nov. 2026 : « Lrxivwzz LLC », « Dkofizpdyx LLC », « Bhdippnt LLC » — nom aléatoire + forme juridique US.
 */
const LEGAL = /\s+(llc|inc\.?|ltd\.?|corp\.?|co\.?)$/i

/** Un mot qui ne ressemble à aucun mot réel : longues suites de consonnes ou presque aucune voyelle. */
export function gibberishWord(w: string): boolean {
  const s = w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  if (!/^[a-z]{6,}$/.test(s)) return false
  const vowels = (s.match(/[aeiou]/g) ?? []).length
  if (vowels / s.length < 0.3) return true
  return /[^aeiou]{4,}/.test(s)
}

/** Nom d’activité typique des robots : un seul mot aléatoire, souvent suivi de « LLC ». */
export function looksLikeBotName(name: string): boolean {
  const n = name.trim()
  const core = n.replace(LEGAL, '')
  const words = core.split(/\s+/).filter(Boolean)
  if (words.length !== 1) return false
  // Une entreprise algérienne est SARL, EURL, SPA… : un mot seul + « LLC/Inc » est la signature de ces robots.
  return gibberishWord(words[0]) || LEGAL.test(n)
}

/**
 * Suite aléatoire collée, typique des robots (vague de nov. 2026 : catégorie « ltUVgpsBspLPoAdXaduEc »,
 * description « DeDZ8DOMV5uWTX3qsmigBZIAlCrak0 »). Aucun mot réel ne change de casse 3 fois ;
 * un nom de marque en CamelCase (« DjezzyBusinessPro ») en change 2 fois au plus.
 */
export function randomToken(text: string): boolean {
  for (const t of text.split(/[^A-Za-z0-9]+/)) {
    if (t.length < 16) continue
    const switches = (t.match(/[a-z](?=[A-Z])/g) ?? []).length
    if (switches >= 3 || (switches >= 2 && /\d/.test(t))) return true
  }
  return false
}

/** Vrai si au moins un champ texte d’un formulaire contient une suite aléatoire. */
export function botFields(values: unknown): boolean {
  const list = values && typeof values === 'object' ? Object.values(values as Record<string, unknown>) : [values]
  return list.some((v) => typeof v === 'string' && randomToken(v))
}
