'use client'

import { useState, type ReactNode } from 'react'
import { dialNumber, shortNumber } from '@/platform/phone'
import { waNumber } from '@/platform/seo/share'
import { sendMetric, type BeaconTarget } from '@/platform/metrics/beacon'
import { requireMember } from '@/platform/ui/memberGate'
import { useTx } from '@/platform/ui/text'
import { Tile } from '@/platform/ui/Tile'
import { toast } from '@/platform/shell/toast'

type Phones = { phone?: string | null; whatsapp?: string | null }

/** Numéros réservés aux comptes : le serveur ne les rend qu’à un membre connecté (`contactField`). */
async function memberPhones(slug: string): Promise<Phones | null> {
  if (!(await requireMember())) return null
  const r = await fetch(`/api/places?where[slug][equals]=${encodeURIComponent(slug)}&limit=1&depth=0&select[phone]=true&select[whatsapp]=true`, { cache: 'no-store' }).catch(() => null)
  return r?.ok ? (((await r.json()).docs?.[0] as Phones) ?? {}) : {}
}

/** Bouton « Appeler » : compose tout de suite un numéro public ; sinon demande la connexion, puis compose. */
export function CallButton({ slug, name, tel, target, className, children }: { slug: string; name: string; tel?: string | null; target?: BeaconTarget | null; className?: string; children: ReactNode }) {
  const tx = useTx()
  const [known, setKnown] = useState<string | null>(tel ? dialNumber(tel) : null)
  const label = tx('Appeler {name}', { name })
  if (known)
    return (
      <a className={className} href={`tel:${known}`} aria-label={label} onClick={() => sendMetric(target, 'call')}>
        {children}
      </a>
    )
  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      onClick={async () => {
        const p = await memberPhones(slug)
        if (!p) return
        const n = dialNumber(p.phone)
        if (!n) return toast(tx('Numéro indisponible pour le moment.'))
        sendMetric(target, 'call')
        setKnown(n)
        window.location.href = `tel:${n}`
      }}
    >
      {children}
    </button>
  )
}

export type ContactLine = { kind: 'web' | 'mail' | 'social'; label: string; href: string; detail?: string }

/**
 * Carte d’action d’un lieu : une ligne entière par moyen de contact, la plus utile d’abord. `garde` : numéros connus, montrés aux
 * comptes connectés seulement.
 */
export function ContactCard({ slug, name, title, note, phone, whatsapp, garde, lines, target, children }: { slug: string; name: string; title: string; note?: string | null; phone?: string | null; whatsapp?: string | null; garde: { tel: boolean; whatsapp: boolean }; lines: ContactLine[]; target?: BeaconTarget | null; children?: ReactNode }) {
  const tx = useTx()
  const [open, setOpen] = useState<Phones>({ phone, whatsapp })
  const tel = dialNumber(open.phone)
  const wa = waNumber(open.whatsapp)
  const arrow = <i aria-hidden="true">›</i>
  async function reveal(kind: 'phone' | 'whatsapp') {
    const p = await memberPhones(slug)
    if (!p) return
    setOpen(p)
    const href = kind === 'phone' ? dialNumber(p.phone) && `tel:${dialNumber(p.phone)}` : waNumber(p.whatsapp) && `https://wa.me/${waNumber(p.whatsapp)}`
    if (!href) return toast(tx('Numéro indisponible pour le moment.'))
    sendMetric(target, kind === 'phone' ? 'call' : 'whatsapp')
    window.location.href = href
  }
  const two = (b: ReactNode, small?: ReactNode) => (
    <span>
      <b>{b}</b>
      {small && <small>{small}</small>}
    </span>
  )
  const locked = tx('Connectez-vous pour voir le numéro')
  return (
    <section className="dd-card dd-contact">
      <h2>{title}</h2>
      {note && <p className="dd-note">{note}</p>}
      <div className="dd-choices">
        {tel ? (
          <a className="dd-choice is-main" href={`tel:${tel}`} onClick={() => sendMetric(target, 'call')}>
            <Tile icon="phone" tone="#16a34a" />
            {two(tx('Appeler'), <bdi>{shortNumber(open.phone!)}</bdi>)}
            {arrow}
          </a>
        ) : garde.tel ? (
          <button type="button" className="dd-choice is-main" onClick={() => reveal('phone')}>
            <Tile icon="phone" tone="#16a34a" />
            {two(tx('Appeler'), locked)}
            {arrow}
          </button>
        ) : null}
        {wa ? (
          <a className="dd-choice" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" onClick={() => sendMetric(target, 'whatsapp')}>
            <Tile icon="chat" tone="#0d9488" />
            {two('WhatsApp')}
            {arrow}
          </a>
        ) : garde.whatsapp ? (
          <button type="button" className="dd-choice" onClick={() => reveal('whatsapp')}>
            <Tile icon="chat" tone="#0d9488" />
            {two('WhatsApp', locked)}
            {arrow}
          </button>
        ) : null}
        {lines.map((l) => (
          <a key={l.href} className="dd-choice" href={l.href} target={l.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">
            <Tile icon={l.kind} tone={{ web: '#2563eb', mail: '#ea580c', social: '#db2777' }[l.kind]} />
            {two(tx(l.label), l.detail && <bdi>{l.detail}</bdi>)}
            {arrow}
          </a>
        ))}
      </div>
      {children}
    </section>
  )
}
