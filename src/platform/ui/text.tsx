'use client'

import { createContext, useContext, useMemo } from 'react'
import { categoryLabel, sectorTitle } from '../i18n'
import { makeT, type DashText, type TFn } from '../shell/dashboard/textCore'
import { useLang } from './lang'

const Ctx = createContext<TFn>(makeT(null))

/** Textes des composants client dans la langue de la page (dictionnaire préparé par le serveur, absent en français). */
export function SiteTextProvider({ text, children }: { text: DashText | null; children: React.ReactNode }) {
  const tx = useMemo(() => makeT(text), [text])
  return <Ctx.Provider value={tx}>{children}</Ctx.Provider>
}

/** Traducteur de la page : `tx(texte français, variables)`, sinon le français. */
export const useTx = () => useContext(Ctx)

/** Texte traduit, pour un composant affiché aussi bien par le serveur que par le navigateur. */
export function Tx({ children }: { children: string }) {
  return <>{useTx()(children)}</>
}

/** Catégorie ou secteur de l’annuaire dans la langue de la page ; un nom déjà traduit reste tel quel. */
export function CategoryName({ children }: { children: string }) {
  const lang = useLang()
  return <>{sectorTitle(categoryLabel(children, lang), lang)}</>
}

/** Métier au singulier en français ; dans les autres langues, la catégorie traduite. */
export function MetierName({ metier, category }: { metier: string; category: string }) {
  return useLang() === 'fr' ? <>{metier}</> : <CategoryName>{category}</CategoryName>
}

/** Flèche « retour » : vers la gauche, vers la droite en arabe. */
export function BackArrow() {
  return <span aria-hidden="true">{useLang() === 'ar' ? '→' : '←'}</span>
}
