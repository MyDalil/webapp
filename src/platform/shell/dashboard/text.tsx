'use client'

import { createContext, useContext, useMemo } from 'react'
import { makeT, type DashText, type TFn } from './textCore'

const Ctx = createContext<TFn>(makeT(null))

/** Libellés des tableaux de bord dans la langue de la page (dictionnaire préparé côté serveur : Neon, puis copie du code). */
export function DashTextProvider({ text, children }: { text?: DashText | null; children: React.ReactNode }) {
  const t = useMemo(() => makeT(text), [text])
  return <Ctx.Provider value={t}>{children}</Ctx.Provider>
}

/** Traducteur de la page : `t(texte français, variables)`, sinon le français. */
export const useT = () => useContext(Ctx)
