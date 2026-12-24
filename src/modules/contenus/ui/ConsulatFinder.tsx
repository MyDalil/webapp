'use client'

import { useTx } from '@/platform/ui/text'
import { useMemo, useState } from 'react'
import { useLang } from '@/platform/ui/lang'
import { dialNumber } from '@/platform/phone'
import { Icon, iconTone } from '@/platform/ui/Icon'
import { MicButton } from '@/platform/ui/MicButton'

export type Rep = { slug: string; name: string; country: string; city: string; kind: string; continent?: string | null; address?: string | null; phone?: string | null; email?: string | null; website?: string | null; jurisdiction?: string | null; onlineServices?: { title: string; url: string }[] | null }

const KIND: Record<string, string> = { ambassade: 'Ambassade', 'consulat-general': 'Consulat général', consulat: 'Consulat' }
const KIND_OF: Record<string, string> = { ambassade: 'Ambassade d’Algérie', 'consulat-general': 'Consulat général d’Algérie', consulat: 'Consulat d’Algérie' }
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Ambassades et consulats d’Algérie : recherche par pays, ville ou région couverte ; un pays = un groupe. */
export function ConsulatFinder({ reps }: { reps: Rep[] }) {
  const tx = useTx()
  const lang = useLang()
  const [q, setQ] = useState('')
  const shown = useMemo(() => {
    const w = norm(q.trim())
    return w ? reps.filter((r) => norm([r.country, tx(r.country), r.city, r.name, r.jurisdiction ?? ''].join(' ')).includes(w)) : reps
  }, [q, reps, tx])
  const byCountry = useMemo(() => {
    const m = new Map<string, Rep[]>()
    for (const r of shown) m.set(r.country, [...(m.get(r.country) ?? []), r])
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'fr'))
  }, [shown])
  return (
    <div className="cs-finder">
      <label className="cs-search">
        <span className="sr-only">{tx('Pays, ville ou département')}</span>
        <Icon name="search" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx('Pays, ville ou département (ex. France, Lyon, 69)')} type="search" enterKeyHint="search" />
        <MicButton />
      </label>
      {!byCountry.length && <p className="sr-note">{tx('Aucun poste trouvé. Essayez le nom du pays.')}</p>}
      {byCountry.map(([country, list]) => (
        <section key={country} className="cs-country" aria-label={tx(country)}>
          <h2>{tx(country)}</h2>
          <ul className="sr-list">
            {list.map((r) => (
              <li key={r.slug} id={r.slug}>
                <article className="rl rl-full">
                  <span className="rl-icon" style={{ ['--ic' as string]: iconTone('passport') }} aria-hidden="true">
                    <Icon name="passport" />
                  </span>
                  <div className="rl-main">
                    <h3>{lang === 'fr' ? r.name : `${tx(KIND_OF[r.kind] ?? r.name)} — ${r.city}`}</h3>
                    <p className="rl-type">
                      {tx(KIND[r.kind] ?? r.kind)} · <bdi>{r.city}</bdi>
                    </p>
                    {r.address && <p>{r.address}</p>}
                    {r.jurisdiction && (
                      <p>
                        <b>{tx('Territoire :')}</b> {r.jurisdiction}
                      </p>
                    )}
                    {!!r.onlineServices?.length && (
                      <p>
                        {r.onlineServices.map((s) => (
                          <a key={s.url} className="list-link" href={s.url} target="_blank" rel="noopener noreferrer">
                            {tx(s.title)} ↗
                          </a>
                        ))}
                      </p>
                    )}
                  </div>
                  <span className="rl-actions">
                    {r.phone && (
                      <a className="is-primary" href={`tel:${dialNumber(r.phone) ?? ''}`} aria-label={`${tx('Appeler')} ${r.phone}`}>
                        {tx('Appeler')}
                      </a>
                    )}
                    {r.website && (
                      <a href={r.website} target="_blank" rel="noopener noreferrer">
                        {tx('Site officiel ↗')}
                      </a>
                    )}
                    {r.email && <a href={`mailto:${r.email}`}>{tx('Email')}</a>}
                  </span>
                </article>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
