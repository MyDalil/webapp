import 'server-only'
import { cache, type ReactNode } from 'react'
import { CATEGORY_T, isLang, SECTOR_T, type Lang } from '@/platform/i18n'
import { makeT, type DashText, type TFn } from '@/platform/shell/dashboard/textCore'
import { SITE_CLIENT, SITE_SERVER, type SiteDict } from './siteText'
import { DASH_TEXT } from './tableaux'

/**
 * Textes des pages publiques en anglais et en arabe (22 déc. 2026, demande de Rad). Clé : le texte français exact, avec ses
 * variables entre accolades, comme pour les tableaux de bord. Composant serveur : `const tx = serverTx()` ; composant client :
 * `const tx = useTx()` (`platform/ui/text.tsx`). Le français ne charge aucun dictionnaire.
 * La langue vient de l’adresse : `withSectionGate` ou `withLang` la range pour la durée du rendu, avant tout composant.
 */
const store = cache((): { lang: Lang } => ({ lang: 'fr' }))
export const setPageLang = (lang: unknown): Lang => (store().lang = isLang(lang) ? lang : 'fr')
export const pageLang = (): Lang => store().lang

const pick = (dict: SiteDict, lang: 'en' | 'ar'): DashText => Object.fromEntries(Object.entries(dict).map(([fr, t]) => [fr, t[lang === 'en' ? 0 : 1]]))
/** Libellés déjà traduits ailleurs (activités, spécialités, catégories, secteurs) : jamais recopiés dans `siteText.ts`. */
const known = (lang: 'en' | 'ar'): DashText => Object.fromEntries(Object.entries({ ...DASH_TEXT, ...CATEGORY_T, ...SECTOR_T }).map(([fr, t]) => [fr, t[lang]]))
const all = { en: { ...known('en'), ...pick({ ...SITE_CLIENT, ...SITE_SERVER }, 'en') }, ar: { ...known('ar'), ...pick({ ...SITE_CLIENT, ...SITE_SERVER }, 'ar') } }
const client = { en: pick(SITE_CLIENT, 'en'), ar: pick(SITE_CLIENT, 'ar') }
const T: Record<Lang, TFn> = { fr: makeT(null), en: makeT(all.en), ar: makeT(all.ar) }

/** Traducteur de la page en cours (composants serveur). */
export const serverTx = (): TFn => T[store().lang]
export const txFor = (lang: Lang): TFn => T[lang]
/** Dictionnaire envoyé au navigateur : seulement les textes des composants client ; rien en français. */
export const clientText = (lang: Lang): DashText | null => (lang === 'fr' ? null : client[lang])

/** Page publique sans contrôle de rubrique : range la langue de l’adresse avant de rendre la page. */
export function withLang<P>(Page: (props: P) => ReactNode | Promise<ReactNode>) {
  return async function Localized(props: P & { params: Promise<Record<string, unknown>> }) {
    setPageLang((await props.params).lang)
    return Page(props)
  }
}
