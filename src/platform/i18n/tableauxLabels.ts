/**
 * Inventaire des libellés des tableaux de bord (11 déc. 2026) : chaque texte passé à `t(…)`, `tr(…)` ou marqué `L(…)`
 * dans les fichiers des tableaux de bord. Sert au test d’exhaustivité de la copie du code (`tableaux.test.ts`) et à la
 * préparation des traductions. Fonction pure (pas de lecture de fichier ici).
 */

/** Fichiers et dossiers des deux tableaux de bord (chemins depuis la racine du dépôt). */
export const DASH_SOURCES = [
  'src/platform/shell/dashboard',
  'src/modules/membres/ui/espace',
  'src/modules/pros/ui/espace',
  'src/modules/pros/ficheRules.ts',
  'src/app/(site)/[lang]/mon-compte',
  'src/app/(site)/[lang]/espace-pro',
] as const

const CALL = /(?<![\w.$])(?:t|tr|L)\(/g

/** Fin du premier argument (virgule ou parenthèse fermante au premier niveau), en sautant les chaînes. */
function firstArg(src: string, from: number): string {
  let depth = 0
  for (let i = from; i < src.length; i++) {
    const c = src[i]
    if (c === "'" || c === '"' || c === '`') {
      const q = c
      for (i++; i < src.length && src[i] !== q; i++) if (src[i] === '\\') i++
      continue
    }
    if (c === '(' || c === '[' || c === '{') depth++
    else if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) return src.slice(from, i)
      depth--
    } else if (c === ',' && depth === 0) return src.slice(from, i)
  }
  return src.slice(from)
}

/** Textes littéraux du premier argument (ternaires compris), sauf ceux comparés (`=== 'D'`). */
export function extractLabels(src: string): string[] {
  const out = new Set<string>()
  for (const m of src.matchAll(CALL)) {
    const arg = firstArg(src, m.index! + m[0].length)
    for (const s of arg.matchAll(/(===?|!==?)?\s*'((?:[^'\\]|\\.)*)'/g)) {
      if (s[1]) continue
      const text = s[2].replace(/\\n/g, '\n').replace(/\\'/g, "'")
      if (/[A-Za-zÀ-ÿ]/.test(text)) out.add(text)
    }
  }
  return [...out]
}
