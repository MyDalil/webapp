import type { Procedure } from '@/payload-types'
import data from './data/traductions.json'

/**
 * Démarches en anglais et en arabe (22 déc. 2026). Clé : texte français exact ; valeur : [anglais, arabe].
 * Une traduction enregistrée dans Neon (`translations`) passe avant. Un texte modifié dans /admin n’a plus de clé ici : il
 * s’affiche en français jusqu’à sa nouvelle traduction, jamais avec une traduction périmée.
 */
const TEXTS = data as unknown as Record<string, readonly [string, string]>
const FIELDS = ['title', 'summary', 'cost', 'delay', 'where'] as const

/** Un texte de démarche dans la langue voulue (titre d’un résultat de recherche) ; sinon le français. */
export const procedureText = (s: string, lang?: string) => (lang === 'en' || lang === 'ar' ? (TEXTS[s]?.[lang === 'en' ? 0 : 1] ?? s) : s)

export function procedureIn<T extends Procedure | null>(p: T, lang?: string): T {
  if (!p || (lang !== 'en' && lang !== 'ar')) return p
  const say = (s: string) => procedureText(s, lang)
  const out = { ...p } as Procedure
  for (const f of FIELDS) if (out[f]) out[f] = say(out[f])
  out.steps = out.steps?.map((s) => ({ ...s, text: say(s.text) }))
  out.documents = out.documents?.map((s) => ({ ...s, text: say(s.text) }))
  return out as T
}
