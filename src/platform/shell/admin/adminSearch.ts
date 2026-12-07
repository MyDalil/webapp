/**
 * Recherche de /admin (7 déc. 2026, demande de Rad) : logique pure, testée. Deux familles de résultats, comme les
 * palettes de commande des meilleurs outils (⌘K) : « Aller à » (écrans, sans réseau) et « Fiches » (contenu, par l’API).
 */
export type NavTarget = { label: string; group: string; href: string; keywords?: string }
export type ContentSource = { slug: string; label: string; titleField: string }

/** Minuscules, sans accents ni ponctuation : « Santé » et « sante » se trouvent l’un l’autre. */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/**
 * Écrans qui correspondent à la saisie : chaque mot doit apparaître (libellé, catégorie ou mots-clés).
 * Classement : libellé qui commence par la saisie, puis mot du libellé qui commence par la saisie, puis le reste.
 */
export function matchTargets(q: string, targets: readonly NavTarget[], limit = 8): NavTarget[] {
  const words = fold(q).split(' ').filter(Boolean)
  if (!words.length) return []
  const scored: { t: NavTarget; score: number; i: number }[] = []
  targets.forEach((t, i) => {
    const label = fold(t.label)
    const hay = `${label} ${fold(t.group)} ${fold(t.keywords ?? '')}`
    if (!words.every((w) => hay.includes(w))) return
    const first = words[0]
    const score = label.startsWith(first) ? 0 : label.split(' ').some((w) => w.startsWith(first)) ? 1 : 2
    scored.push({ t, score, i })
  })
  return scored.sort((a, b) => a.score - b.score || a.i - b.i).slice(0, limit).map((x) => x.t)
}

/** Requête REST Payload pour chercher une fiche par son titre (brouillons compris, champ titre seulement). */
export function contentQuery(src: ContentSource, q: string, limit = 4): string {
  const p = new URLSearchParams()
  p.set(`where[${src.titleField}][like]`, q.trim().slice(0, 80))
  p.set('limit', String(limit))
  p.set('depth', '0')
  p.set('draft', 'true')
  p.set(`select[${src.titleField}]`, 'true')
  return `/api/${src.slug}?${p.toString()}`
}

/** Une saisie de deux caractères au moins déclenche la recherche de fiches. */
export const searchesContent = (q: string) => fold(q).length >= 2
