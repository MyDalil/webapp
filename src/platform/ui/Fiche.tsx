import type { ReactNode } from 'react'
import Link from './Link'
import { serverTx } from '@/platform/i18n/site'
import { Tile, factTile, type PicName } from './Tile'

/**
 * Blocs communs des fiches (lieu, praticien, prestataire, annonce) — modèle du 10 déc. 2026, étendu à tout le site à la demande de
 * Rad (23 déc.). Ordre fixe : carte ou photo, identité, action propre à la catégorie, « En bref », « Infos pratiques », autour.
 * Une donnée absente n’a pas de ligne.
 */
export type Fact = { label: string; value: string; icon?: PicName; tone?: string }

export function FicheFacts({ title, facts, children }: { title: string; facts: Fact[]; children?: ReactNode }) {
  const tx = serverTx()
  if (!facts.length) return null
  return (
    <section className="dd-card">
      <h2>{title}</h2>
      <ul className="dd-facts">
        {facts.map((f) => {
          const t = factTile(f.label)
          return (
            <li key={f.label}>
              <Tile icon={f.icon ?? t.icon} tone={f.tone ?? t.tone} />
              <span>{tx(f.label)}</span>
              <b>{f.value}</b>
            </li>
          )
        })}
      </ul>
      {children}
    </section>
  )
}

export function FicheInfo({ icon, tone, label, children }: { icon: PicName; tone: string; label: string; children: ReactNode }) {
  return (
    <div>
      <dt>
        <Tile small icon={icon} tone={tone} />
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  )
}

export type NearItem = { href: string; title: string; detail: string; tile: ReactNode }
export function FicheNear({ title, items, more }: { title: string; items: NearItem[]; more?: { href: string; label: string } | null }) {
  if (!items.length) return null
  return (
    <section className="dd-card">
      <h2>{title}</h2>
      <ul className="dd-near">
        {items.map((o) => (
          <li key={o.href}>
            <Link href={o.href} prefetch={false}>
              {o.tile}
              <span>
                <b>
                  <bdi>{o.title}</bdi>
                </b>
                <small>{o.detail}</small>
              </span>
              <i aria-hidden="true">›</i>
            </Link>
          </li>
        ))}
      </ul>
      {more && (
        <Link className="dd-all" href={more.href} prefetch={false}>
          {more.label} <span aria-hidden="true">›</span>
        </Link>
      )}
    </section>
  )
}
