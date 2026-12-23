'use client'

import { useTx } from '@/platform/ui/text'
import { getAccount } from '@/platform/ui/memberHint'
import Link from '@/platform/ui/Link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useLangRouter } from '@/platform/ui/lang'
import { HOSTED_ABROAD } from '@/platform/referentiel/conformite'
import { SmartText } from '@/platform/ui/SmartText'
import { Tile, Pic, TONES } from '@/platform/ui/Tile'

type Mode = 'cabinet' | 'visio'
type Day = { date: string; slots: { start: string; modes: Mode[] }[] }

const TZ = 'Africa/Algiers'
const dayLabel = (d: string) => {
  const date = new Date(`${d}T12:00:00Z`)
  return {
    wd: new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone: TZ }).format(date).replace('.', ''),
    dm: new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: TZ }).format(date).replace('.', ''),
  }
}
const hour = (iso: string) => new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(new Date(iso))
const longDate = (iso: string) => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ }).format(new Date(iso))
const shortDate = (iso: string) => new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: TZ }).format(new Date(iso))
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
const todayAlgiers = () => new Date(Date.now() + 3600e3).toISOString().slice(0, 10)

/** Prise de rendez-vous en étapes (maquette « Docteur Démo » validée par Rad, 10 déc. 2026) : motif, créneau, confirmation. */
export function SlotPicker({ slug, name, modes, visioSoon, cancelNoticeHours, motifs = [] }: { slug: string; name: string; modes: Mode[]; visioSoon: boolean; cancelNoticeHours: number; motifs?: { name: string; minutes: number }[] }) {
  const tx = useTx()
  const router = useLangRouter()
  const params = useSearchParams()
  const replaces = params.get('replaces')
  const [mode, setMode] = useState<Mode>(modes[0] ?? 'cabinet')
  const [from, setFrom] = useState(todayAlgiers())
  const [days, setDays] = useState<Day[] | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [picked, setPicked] = useState<string | null>(params.get('start'))
  const [member, setMember] = useState<{ firstName: string; verified: boolean; proches?: string[]; mineurs?: string[] } | null | undefined>(undefined)
  // Motif choisi avant le créneau (sa durée fixe celle du rendez-vous) ; « Pour » : moi ou un proche.
  const [motif, setMotif] = useState<string>(motifs.length === 1 ? motifs[0].name : (motifs.find((m) => m.name === params.get('motif'))?.name ?? ''))
  const [pour, setPour] = useState('')
  const [reason, setReason] = useState('')
  const [consent, setConsent] = useState(false)
  const [accordProche, setAccordProche] = useState(false)
  const [state, setState] = useState<{ busy?: boolean; error?: string; done?: boolean; id?: number }>({})

  const load = useCallback(async () => {
    setDays(null)
    if (motifs.length && !motif) return
    const r = await fetch(`/api/rdv/creneaux?praticien=${encodeURIComponent(slug)}&from=${from}&days=5&mode=${mode}${motif ? `&motif=${encodeURIComponent(motif)}` : ''}`, { cache: 'no-store' })
    setDays(r.ok ? (await r.json()).days : [])
  }, [slug, from, mode, motif, motifs.length])
  useEffect(() => {
    load()
  }, [load])
  useEffect(() => {
    getAccount()
      .then((d) => setMember(d.member as never))
      .catch(() => setMember(null))
  }, [])

  const maxRows = useMemo(() => Math.max(0, ...(days ?? []).map((d) => d.slots.length)), [days])
  const rows = expanded ? maxRows : Math.min(maxRows, 5)
  const empty = days && days.every((d) => !d.slots.length)

  const choose = (start: string) => {
    if (member === null) {
      const back = `/praticiens/${slug}?start=${encodeURIComponent(start)}${motif ? `&motif=${encodeURIComponent(motif)}` : ''}${replaces ? `&replaces=${replaces}` : ''}`
      router.push(`/connexion/particulier?next=${encodeURIComponent(back)}`)
      return
    }
    setPicked(start)
    setState({})
  }

  const confirm = async () => {
    if (!picked) return
    setState({ busy: true })
    const r = await fetch('/api/rdv', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ praticien: slug, start: picked, mode, reason, consent, replaces, motif: motif || undefined, pour: pour || undefined, accordProche }) })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) {
      setState({ error: d.error ?? 'Réservation impossible.' })
      if (r.status === 409) load()
      return
    }
    setState({ done: true, id: d.id })
  }

  const place = (m: Mode) => (m === 'visio' ? tx('En visio') : tx('Au cabinet'))
  // Un seul motif, ou aucun : l’étape « motif » n’existe pas.
  const steps = motifs.length > 1 ? 3 : 2
  const step = motifs.length > 1 && !motif ? 1 : picked ? steps : steps - 1
  const first = days?.flatMap((d) => d.slots)[0]?.start

  if (state.done && picked)
    return (
      <div className="dd-card dd-done" role="status">
        <span className="booking-check" aria-hidden="true">✓</span>
        <h2>{tx('Rendez-vous confirmé')}</h2>
        <div className="dd-recap">
          <b>{name}</b>
          <span>
            {longDate(picked)} à {hour(picked)}
          </span>
          <small>{[motif && tx(motif), place(mode)].filter(Boolean).join(' · ')}</small>
        </div>
        <p className="booking-note">{tx('Un email de confirmation vous a été envoyé, avec un rappel la veille.')}</p>
        <Link className="button primary" href="/mon-compte">
          {tx('Voir mes rendez-vous')}
        </Link>
        {state.id && (
          <a className="button outline" href={`/api/rdv/${state.id}/agenda`}>
            {tx('Ajouter à mon agenda')}
          </a>
        )}
      </div>
    )

  return (
    <div className="dd-card dd-book">
      <div className="dd-head">
        <h2>{replaces ? tx('Choisir un nouveau créneau') : tx('Prendre rendez-vous')}</h2>
        <span>{tx('Étape {n} sur {total}', { n: step, total: steps })}</span>
      </div>
      <div className="dd-bars" aria-hidden="true">
        {Array.from({ length: steps }, (_, i) => (
          <i key={i} className={i < step ? 'is-on' : undefined} />
        ))}
      </div>

      {motifs.length > 1 && !motif ? (
        <div className="dd-choices">
          <p>{tx('Choisissez le motif de consultation')}</p>
          {motifs.map((m, i) => (
            <button key={m.name} type="button" className="dd-choice" onClick={() => { setMotif(m.name); setPicked(null) }}>
              <Tile icon={/suivi|contr[ôo]le|renouvel/i.test(m.name) ? 'refresh' : 'patient'} tone={TONES[(i * 2) % TONES.length]} />
              <span>{tx(m.name)}</span>
              <i aria-hidden="true">›</i>
            </button>
          ))}
        </div>
      ) : picked ? (
        <div className="booking-confirm">
          <div className="dd-picked">
            <Tile icon="calendar" tone="#16a34a" />
            <span>
              <b>
                {longDate(picked)} à {hour(picked)}
              </b>
              <small>{[motif && tx(motif), place(mode)].filter(Boolean).join(' · ')}</small>
            </span>
            <button type="button" className="auth-link" onClick={() => setPicked(null)}>
              {tx('Modifier')}
            </button>
          </div>
          {!!member?.proches?.length && (
            <div className="booking-modes" role="radiogroup" aria-label={tx('Pour')}>
              {['', ...member.proches].map((p) => (
                <button key={p || 'moi'} type="button" role="radio" aria-checked={pour === p} onClick={() => { setPour(p); setAccordProche(false) }}>
                  {p || tx('Moi')}
                </button>
              ))}
            </div>
          )}
          {member && !member.verified && <p className="auth-msg error">{tx('Confirmez d’abord votre adresse email : le lien vous a été envoyé à l’inscription.')}</p>}
          {/* Motif déjà choisi à l’étape 1 : rien à réécrire. */}
          {!motif && (
            <label className="booking-field">
              {tx('Motif (facultatif)')}
              <SmartText value={reason} onChange={setReason} maxLength={300} placeholder={tx('Ex. première consultation, suivi…')} ariaLabel={tx('Motif')} />
              <small>{tx('N’indiquez pas d’informations médicales détaillées.')}</small>
            </label>
          )}
          {pour && (
            <label className="auth-check">
              <input type="checkbox" checked={accordProche} onChange={(e) => setAccordProche(e.target.checked)} />
              <span>{member?.mineurs?.includes(pour) ? tx('Je suis le parent ou le représentant légal de {name}.', { name: pour }) : tx('{name} est d’accord pour que je prenne ce rendez-vous.', { name: pour })}</span>
            </label>
          )}
          <label className="auth-check">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>
              {tx('J’accepte que mes nom, téléphone, email et motif soient transmis à')}{' '}{name}{' '}{HOSTED_ABROAD ? tx('pour ce rendez-vous, et hébergés en Allemagne (') : tx('pour ce rendez-vous (')}<Link href="/confidentialite">{tx('confidentialité')}</Link>).
            </span>
          </label>
          {state.error && <p className="auth-msg error" role="alert">{state.error}</p>}
          <button className="button primary booking-submit" disabled={!consent || (!!pour && !accordProche) || state.busy || !member?.verified} onClick={confirm}>
            {state.busy ? tx('Réservation…') : replaces ? tx('Confirmer le déplacement') : tx('Confirmer le rendez-vous')}
          </button>
          <p className="booking-note">{tx('Annulation gratuite en ligne jusqu’à')}{' '}{cancelNoticeHours}{' '}{tx('h avant.')}</p>
        </div>
      ) : (
        <>
          {motifs.length > 1 && (
            <p className="dd-motif">
              <span>
                {tx('Motif :')} <b>{tx(motif)}</b>
              </span>
              <button type="button" className="auth-link" onClick={() => setMotif('')}>
                {tx('Modifier')}
              </button>
            </p>
          )}
          {(modes.length > 1 || visioSoon) && (
            <div className="booking-modes dd-seg" role="radiogroup" aria-label={tx('Type de consultation')}>
              {(['cabinet', 'visio'] as Mode[]).map((m) => {
                const available = modes.includes(m)
                return (
                  <button key={m} type="button" role="radio" aria-checked={mode === m} disabled={!available} onClick={() => { setMode(m); setPicked(null) }}>
                    <Pic name={m === 'cabinet' ? 'home' : 'video'} color={m === 'cabinet' ? '#ea580c' : '#7c3aed'} />
                    {place(m)}
                    {!available && m === 'visio' && <small>{tx('Bientôt')}</small>}
                  </button>
                )
              })}
            </div>
          )}
          {first && (
            <p className="dd-next">
              {tx('Prochaine disponibilité :')}{' '}
              <b>
                {shortDate(first)} · {hour(first)}
              </b>
            </p>
          )}
          <div className="slot-nav">
            <button type="button" aria-label={tx('Jours précédents')} disabled={from <= todayAlgiers()} onClick={() => setFrom(addDays(from, -5))}>
              ‹
            </button>
            <div className="slot-days">
              {(days ?? Array.from({ length: 5 }, (_, i) => ({ date: addDays(from, i), slots: [] }))).map((d) => {
                const l = dayLabel(d.date)
                return (
                  <div key={d.date} className="slot-day">
                    <b>{l.wd}</b>
                    <span>{l.dm}</span>
                  </div>
                )
              })}
            </div>
            <button type="button" aria-label={tx('Jours suivants')} onClick={() => setFrom(addDays(from, 5))}>
              ›
            </button>
          </div>
          {!days ? (
            <div className="slot-grid is-loading" aria-busy="true">
              {Array.from({ length: 15 }, (_, i) => (
                <span key={i} className="slot-skeleton" />
              ))}
            </div>
          ) : empty ? (
            <div className="slot-empty">
              <p>{tx('Aucune disponibilité sur ces jours.')}</p>
              <button type="button" className="button outline" onClick={() => setFrom(addDays(from, 5))}>
                {tx('Voir les jours suivants')}
              </button>
            </div>
          ) : (
            <>
              <div className="slot-grid">
                {days.map((d) => (
                  <div key={d.date} className="slot-col">
                    {Array.from({ length: rows }, (_, i) => {
                      const s = d.slots[i]
                      return s ? (
                        <button key={s.start} type="button" className="slot" onClick={() => choose(s.start)}>
                          {hour(s.start)}
                        </button>
                      ) : (
                        <span key={i} className="slot slot-none">—</span>
                      )
                    })}
                  </div>
                ))}
              </div>
              {maxRows > 5 && (
                <button type="button" className="auth-link slot-more" onClick={() => setExpanded(!expanded)}>
                  {expanded ? tx('Voir moins d’horaires') : tx('Voir plus d’horaires')}
                </button>
              )}
            </>
          )}
          <p className="booking-note">{tx('Heures d’Alger.')}{' '}{member === null ? tx('Vous créerez votre compte gratuit en 30 secondes au moment de confirmer.') : ''}</p>
        </>
      )}
    </div>
  )
}
