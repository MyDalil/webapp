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
/** Titres dans l’ordre pour les lecteurs d’écran : un niveau sauté (h1 puis h3) est annoncé au bon niveau, le dessin ne change pas. */
function levels(nodes: Node[], seen = { last: 1 }): Node[] {
  return nodes.map((n) => {
    if (!Array.isArray(n)) return n
    const at = n.length - 1
    const m = n[0] === 'el' ? /^h([1-6])$/.exec(String(n[1])) : null
    const copy = [...n] as unknown[]
    if (m) {
      const level = Math.min(Number(m[1]), seen.last + 1)
      seen.last = level
      if (level !== Number(m[1])) copy[2] = { ...(n[2] as object), 'aria-level': level }
    }
    if (Array.isArray(n[at]) && n[0] !== 'client') copy[at] = levels(n[at] as Node[], seen)
    return copy as unknown as Node
  })
}

export function Tree({ nodes, overrides }: { nodes: Node[]; overrides?: Record<string, Record<string, unknown>> }) {
  return <>{levels(nodes).map((n, i) => render(n, i, overrides))}</>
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
