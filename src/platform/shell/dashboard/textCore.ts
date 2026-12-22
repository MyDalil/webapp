import type { Lang } from '@/platform/i18n'

/**
 * Libellés des tableaux de bord en français, anglais et arabe (11 déc. 2026, demande de Rad).
 * La clé est le texte français, avec des variables entre accolades : `Bonjour {nom}.`
 * Traductions : copie de secours dans le code (`platform/i18n/tableaux.ts`), et dans Neon (collection `translations`,
 * `collection` = « interface ») ; Neon d’abord (`platform/i18n/interface.ts`). Fonctions pures, testées.
 */
export type DashText = Record<string, string>
export type TFn = (fr: string, vars?: Record<string, string | number>) => string

/** Marque un libellé défini hors d’un appel à `t` (tableaux de libellés) : il est traduit à l’affichage par `t(label)`. */
export const L = <T extends string>(fr: T): T => fr

/** Remplace `{nom}` par la valeur ; une variable inconnue reste visible telle quelle. */
export const fill = (s: string, vars?: Record<string, string | number>) => (vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s)

/** Traducteur : texte de la langue demandée, sinon le français (jamais de texte vide). */
export const makeT = (dict?: DashText | null): TFn => (fr, vars) => fill(dict?.[fr] || fr, vars)

/** Prix affiché : montant inchangé, mots traduits (« 45 000 DA / mois · négociable »). */
const PRICE_WORDS = /\/ mois|\/ nuit|\/h|négociable|Prix à convenir|Prix sur demande|Salaire à discuter|Gratuit|le forfait|la séance|par meuble|DA/g
export const priceText = (s: string, tx: TFn) => s.replace(PRICE_WORDS, (m) => tx(m))

/** Langue des dates et heures : français et arabe d’Algérie (mois « جانفي », chiffres latins), anglais britannique (jour avant le mois). */
export const LOCALE: Record<Lang, string> = { fr: 'fr-FR', en: 'en-GB', ar: 'ar-DZ' }
export const TZ = 'Africa/Algiers'

/** Date ou heure dans la langue de la page (fuseau d’Alger, heures sur 24 h). */
export const fmtDate = (lang: Lang, iso: string | Date, o: Intl.DateTimeFormatOptions, tz = TZ) => new Intl.DateTimeFormat(LOCALE[lang], { timeZone: tz, ...(o.hour ? { hourCycle: 'h23' as const } : {}), ...o }).format(typeof iso === 'string' ? new Date(iso) : iso)

/** Majuscule initiale (dates en toutes lettres, en français). */
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
