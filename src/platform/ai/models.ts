/**
 * Tri des modèles et coûts (5 déc. 2026, décision de Rad) :
 * - Claude Haiku 5.5 pour le courant ; modèle fort (Claude Sonnet 5.5) pour une demande complexe ;
 * - plafond IA mensuel 30 $ (AI_MONTHLY_BUDGET_USD) ; alerte à 80 % ; à 100 %, retour à Haiku seul.
 * Tarifs : catalogue officiel de la passerelle IA Vercel, relevé le 5 déc. 2026, en millionièmes de dollar par jeton.
 * Fonctions pures (sans réseau ni base) : testées dans models.test.ts.
 */
export const AI_MODEL = 'claude-haiku-5-5'
export const STRONG_MODEL_DEFAULT = 'claude-sonnet-5-5'

/** Tarifs (µ$ par jeton). Haiku 5.5 : 0,10 $ / 0,50 $ par million ; Sonnet 5.5 : 2 $ / 10 $ ; Opus 5.5 : 4 $ / 20 $. */
export const PRICES: Record<string, { input: number; output: number }> = {
  'claude-haiku-5-5': { input: 0.1, output: 0.5 },
  'claude-sonnet-5-5': { input: 2, output: 10 },
  'claude-opus-5-5': { input: 4, output: 20 },
  // Modèle de secours de l’offre gratuite (catalogue de la passerelle, 22 déc. 2026).
  'mistral-5-nano': { input: 0.105, output: 0.3 },
}
/** Modèle inconnu : tarif le plus cher connu (jamais de coût sous-estimé). */
const FALLBACK_PRICE = PRICES['claude-opus-5-5']

/** claude-haiku-5-5, anthropic/claude-haiku-5.5 → claude-haiku-5-5. */
export const modelKey = (m: string) => m.replace(/^(anthropic|mistral)\//, '').replace(/\./g, '-')

export const priceOf = (model: string) => PRICES[modelKey(model)] ?? FALLBACK_PRICE

export const costMicros = (model: string, inputTokens: number, outputTokens: number) => {
  const p = priceOf(model)
  return Math.ceil(inputTokens * p.input + outputTokens * p.output)
}

export const strongModel = (env: Record<string, string | undefined> = process.env) => env.AI_STRONG_MODEL?.trim() || STRONG_MODEL_DEFAULT

/** Plafond mensuel en µ$ (défaut 30 $). */
export const monthlyBudgetMicros = (env: Record<string, string | undefined> = process.env) => (Number(env.AI_MONTHLY_BUDGET_USD) || 30) * 1_000_000

/** Seuils du plafond : « ok », « alerte » (80 % et plus), « plafond » (100 % et plus). */
export function budgetLevel(spentMicros: number, budgetMicros: number): 'ok' | 'alerte' | 'plafond' {
  if (spentMicros >= budgetMicros) return 'plafond'
  if (spentMicros >= budgetMicros * 0.8) return 'alerte'
  return 'ok'
}

const COMPLEX = /\b(analys\w*|strat[ée]gi\w*|plan(?:ifi\w*)?|compar\w*|rapport|bilan|conseil\w*|pourquoi|r[ée]dig\w*|campagne\w*|newsletter|d[ée]veloppement|audit\w*|budget|finance\w*|optimis\w*|priorit\w*|r[ée]fl[ée]chi\w*|synth[èe]s\w*)\b/i

/**
 * Demande complexe ? Mot-clé de réflexion (analyse, stratégie, rapport, rédiger…), message long (plus de 500 caractères),
 * plusieurs questions (3 et plus), ou demande explicite « /fort ».
 */
export function isComplex(text: string): boolean {
  const t = text.trim()
  if (/^\/fort\b/i.test(t)) return true
  if (t.length > 500) return true
  if ((t.match(/\?/g) ?? []).length >= 3) return true
  return COMPLEX.test(t)
}

/** Modèle d’un tour de l’orchestrateur : Haiku par défaut ; fort si complexe et plafond non atteint. */
export function chooseModel(text: string, spentMicros: number, env: Record<string, string | undefined> = process.env): { model: string; raison: 'courant' | 'complexe' | 'plafond' } {
  const complex = isComplex(text)
  if (!complex) return { model: AI_MODEL, raison: 'courant' }
  if (spentMicros >= monthlyBudgetMicros(env)) return { model: AI_MODEL, raison: 'plafond' }
  return { model: strongModel(env), raison: 'complexe' }
}
