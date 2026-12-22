import { createElement, Fragment, type ReactNode } from 'react'
import Link from '@/platform/ui/Link'
import type { Node } from '../content'
import { ISLANDS } from './islands'
import { serverTx } from '@/platform/i18n/site'

// Corriger aussi les versions historiques déjà publiées dans le CMS, sans réécrire leurs autres textes.
const legacyText = new Map([
  ['Guide & Installation Algérie', 'DALIL'],
  ['Connectez-vous avec ChatGPT avant l’envoi. Les justificatifs resteront privés.', 'Connectez-vous à DALIL avec le code reçu par email avant l’envoi. Vos justificatifs restent privés.'],
  ['CANDIDATURE RÉELLE', 'Candidature professionnelle'],
  ['Être informé de l’ouverture', 'Recevoir les actualités professionnelles'],
  ['RECEVOIR LES PROCHAINES OUVERTURES', 'Newsletter professionnelle'],
  // Nombre sans source publiée (22 déc. 2026).
  ['Rejoignez les 7 900 personnes qui font vivre le guide.', 'Rejoignez celles et ceux qui font vivre le guide.'],
])

/** Texte d’un nœud dans la langue de la page ; les espaces autour (« Voir » + lien) sont gardés. */
const translated = (s: string) => {
  const core = s.trim()
  return core ? s.replace(core, () => serverTx()(core)) : s
}
/** Attributs lus par les visiteurs ou par un lecteur d’écran. */
const SPOKEN = ['alt', 'title', 'aria-label', 'placeholder'] as const
const localized = (p: Record<string, unknown>) => {
  for (const k of SPOKEN) if (typeof p[k] === 'string') p[k] = translated(p[k])
  return p
}

/** Rend un arbre de contenu extrait du prototype. */
export function Tree({ nodes, overrides }: { nodes: Node[]; overrides?: Record<string, Record<string, unknown>> }) {
  return <>{nodes.map((n, i) => render(n, i, overrides))}</>
}

function render(n: Node, key: number, overrides?: Record<string, Record<string, unknown>>): ReactNode {
  if (n === null || n === undefined) return null
  if (typeof n === 'number') return n
  if (typeof n === 'string') return translated(legacyText.get(n) ?? n)
  if (!Array.isArray(n)) return null
  const kids = (list: Node[]) => list.map((c, i) => render(c, i, overrides))
  if (n[0] === 'el') {
    const [, tag, props, children] = n
    const p = localized({ ...props, key } as Record<string, unknown>)
    if (tag === 'img' || tag === 'input' || tag === 'br' || tag === 'hr' || tag === 'meta' || tag === 'link' || tag === 'source') return createElement(tag, p)
    return createElement(tag, p, ...kids(children))
  }
  if (n[0] === 'link') {
    const [, props, children] = n
    const { href, ...rest } = props as { href: string } & Record<string, unknown>
    return (
      <Link key={key} href={href || '/'} {...(rest as object)}>
        {kids(children)}
      </Link>
    )
  }
  if (n[0] === 'client') {
    const [, name, props] = n
    const Comp = ISLANDS[name]
    if (!Comp) return <Fragment key={key} />
    const { children, ...rest } = props as { children?: Node[] } & Record<string, unknown>
    return <Comp key={key} {...rest} {...(overrides?.[name] ?? {})}>{children ? kids(children) : null}</Comp>
  }
  return null
}
