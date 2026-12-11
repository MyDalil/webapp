'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from '@/platform/ui/Link'
import { I, RUBRIC, ST } from '@/platform/shell/dashboard/icons'
import { Svg } from '@/platform/shell/dashboard/Svg'
import { useT } from '@/platform/shell/dashboard/text'
import { L, cap, fmtDate, type TFn } from '@/platform/shell/dashboard/textCore'
import { useLang } from '@/platform/ui/lang'
import type { Lang } from '@/platform/i18n'
import type { Block, HistoryItem } from '../../espace'
import type { Base, Home as HomeData, Place } from './types'

const BLOCKS: [Block, string][] = [['cal', L('Calendrier')], ['msg', L('Messages')], ['hist', L('Historique')], ['near', L('Près de vous')]]
const patch = (body: Record<string, unknown>) => fetch('/api/compte/espace', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null)
const hhmm = (iso: string, lang: Lang, t: TFn) => {
  const d = new Date(iso)
  const day = (x: Date) => new Date(x.getTime() + 3600e3).toISOString().slice(0, 10)
  const now = new Date()
  if (day(d) === day(now)) return fmtDate(lang, d, { hour: '2-digit', minute: '2-digit' })
  if (day(d) === day(new Date(now.getTime() - 864e5))) return t('Hier')
  return fmtDate(lang, d, { day: 'numeric', month: 'short' })
}
/** Initiales des jours, du dimanche au samedi, dans la langue de la page (4 au 10 janv. 2026 : dimanche → samedi). */
const weekInitials = (lang: Lang) => Array.from({ length: 7 }, (_, i) => fmtDate(lang, `2026-01-${String(4 + i).padStart(2, '0')}T12:00:00Z`, { weekday: 'narrow' }, 'UTC'))

/** Accueil du tableau de bord particulier (maquettes Main et Mobile). */
export function Home({ base, home, history: initialHistory }: { base: Base; home: HomeData; history: HistoryItem[] }) {
  const t = useT()
  const lang = useLang()
  const [hidden, setHidden] = useState<Block[]>(base.espace.prefs.hidden)
  const [custom, setCustom] = useState(false)
  const [hf, setHf] = useState<'all' | 'search' | 'view'>('all')
  const [history, setHistory] = useState(initialHistory)
  const [near, setNear] = useState<Place[]>(home.near)
  const [month, setMonth] = useState(() => new Date(home.today).toISOString().slice(0, 7))
  const today = new Date(new Date(home.today).getTime() + 3600e3).toISOString().slice(0, 10)

  // Géolocalisation choisie par le membre : les adresses autour de lui ; sinon celles de sa ville.
  useEffect(() => {
    if (!base.espace.prefs.geo || !navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        fetch(`/api/compte/pres?lat=${pos.coords.latitude.toFixed(4)}&lng=${pos.coords.longitude.toFixed(4)}`, { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => d?.places?.length && setNear(d.places))
          .catch(() => {})
      },
      () => {},
      { maximumAge: 600000, timeout: 8000 },
    )
  }, [base.espace.prefs.geo])

  const toggleBlock = (b: Block) => {
    const next = hidden.includes(b) ? hidden.filter((x) => x !== b) : [...hidden, b]
    setHidden(next)
    void patch({ prefs: { hidden: next } })
  }
  const removeHist = (id: string) => {
    setHistory((h) => h.filter((x) => x.id !== id))
    void fetch('/api/compte/historique', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) }).catch(() => null)
  }
  const clearHist = () => {
    setHistory([])
    void fetch('/api/compte/historique', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) }).catch(() => null)
  }
  const days = useMemo(() => {
    const [y, m] = month.split('-').map(Number)
    const first = new Date(Date.UTC(y, m - 1, 1))
    const n = new Date(Date.UTC(y, m, 0)).getUTCDate()
    const cells: { n: string; cls: string; key: string }[] = []
    for (let i = 0; i < first.getUTCDay(); i++) cells.push({ n: '', cls: 'no', key: `v${i}` })
    for (let d = 1; d <= n; d++) {
      const date = `${month}-${String(d).padStart(2, '0')}`
      const ev = home.events.filter((e) => e.date === date)
      const cls = ev.some((e) => e.kind === 'c') ? 'c' : ev.some((e) => e.kind === 'i') ? 'i' : date === today ? 'today' : ''
      cells.push({ n: String(d), cls, key: date })
    }
    while (cells.length % 7) cells.push({ n: '', cls: 'no', key: `f${cells.length}` })
    return cells
  }, [month, home.events, today])
  const monthLabel = (() => {
    return cap(fmtDate(lang, `${month}-15T00:00:00Z`, { month: 'long', year: 'numeric' }, 'UTC'))
  })()
  const shift = (k: number) => {
    const [y, m] = month.split('-').map(Number)
    const d = new Date(Date.UTC(y, m - 1 + k, 1))
    setMonth(d.toISOString().slice(0, 7))
  }
  const dateChip = (() => {
    return cap(fmtDate(lang, home.today, { weekday: 'long', day: 'numeric', month: 'long' }))
  })()
  const hist = history.filter((h) => hf === 'all' || h.k === hf)
  const show = (b: Block) => !hidden.includes(b)
  const proLabel = base.pro ? t('Mon espace\npro') : t('Passer\nen Pro')
  const quick: [string, string, keyof typeof RUBRIC | 'pro'][] = [
    [t('Prendre\nrendez-vous'), '/praticiens', 'sante'],
    [t('Trouver un\nprestataire'), '/services', 'services'],
    [t('Déposer une\nannonce'), '/annonces/deposer', 'annonces'],
    [proLabel, '/espace-pro', 'pro'],
  ]
  const shown = home.cards.filter((c) => !('empty' in c)).length

  return (
    <>
      <div className="db-hello">
        <h1>{t('Bonjour {nom}.', { nom: base.firstName })}</h1>
        <div>
          {base.wilaya.name && (
            <Link className="db-chip" href="/mon-compte/parametres?ecran=prefs">
              <Svg d={`${I.pin}M12 6.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z`} size={13} stroke="#0F9D58" width={2} />
              {base.wilaya.name}
            </Link>
          )}
          <span className="db-chip db-hidecompact">{dateChip}</span>
          <button className="db-round rb db-hidecompact" type="button" onClick={() => setCustom(!custom)} aria-label={t('Personnaliser mon dashboard')} aria-expanded={custom}>
            <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
              <path d={I.sliders} />
              <circle cx="15" cy="7" r="2" />
              <circle cx="9" cy="17" r="2" />
            </svg>
          </button>
          {custom && (
            <div className="db-pop">
              <b>{t('Blocs affichés')}</b>
              {BLOCKS.map(([k, label]) => (
                <button key={k} type="button" role="switch" aria-checked={show(k)} onClick={() => toggleBlock(k)}>
                  {t(label)}
                  <span className="db-switch sm" aria-hidden="true">
                    <span />
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {!base.verified && <p className="auth-msg error">{t('Confirmez votre adresse email pour pouvoir réserver ou envoyer une demande : le lien vous a été envoyé à {email}.', { email: base.email })}</p>}

      <div className="db-row">
        <section className="db-card db-prof">
          <div className="db-me db-hidecompact">
            <span>{base.photo ? <img src={base.photo} alt="" /> : base.initial}</span>
            <span>
              <b>{base.firstName}</b>
              <small>{t('Compte particulier')}</small>
            </span>
          </div>
          <div className="db-quick">
            {quick.map(([label, href, k]) => (
              <Link key={href} href={href}>
                <i style={k === 'pro' ? { borderColor: 'var(--line)' } : { background: RUBRIC[k].tint }}>
                  <Svg d={k === 'pro' ? I.pro : I[k]} size={18} stroke={k === 'pro' ? 'var(--green)' : RUBRIC[k].color} />
                </i>
                {label}
              </Link>
            ))}
          </div>
          {home.next && (
            <Link className="db-next" href={home.next.href}>
              <span className="db-day">
                <small>{home.next.day}</small>
                <b>{home.next.num}</b>
              </span>
              <span>
                <small>{t('Mon prochain rendez-vous')}</small>
                <b className="one">{home.next.text}</b>
              </span>
              <Svg d={I.chev} size={15} width={2} />
            </Link>
          )}
        </section>

        <section className="db-card db-encours">
          <div className="db-head">
            <h2 className="db-h2">{t('En cours')}</h2>
            <span className="db-muted">
              {t(shown > 1 ? '{n} éléments' : '{n} élément', { n: shown })}
            </span>
          </div>
          <div className="db-cards3">
            {home.cards.map((c) =>
              'empty' in c ? (
                <Link key={c.rubric} className="db-ec is-empty it" href={c.href}>
                  {t(c.empty)}
                </Link>
              ) : (
                <Link key={c.rubric} className="db-ec it" href={c.href} style={{ background: RUBRIC[c.rubric].tint }}>
                  <span>
                    <span className="db-ico" style={{ background: RUBRIC[c.rubric].color }}>
                      <Svg d={I[c.rubric]} size={14} stroke="#fff" width={2} />
                    </span>
                    <span className="pill">{c.date}</span>
                  </span>
                  <span className="t one">{c.title}</span>
                  <span className="s one">{c.sub}</span>
                  <span className="db-steps" aria-hidden="true">
                    {[1, 2, 3].map((k) => (
                      <span key={k} style={k <= c.steps ? { background: RUBRIC[c.rubric].color } : undefined} />
                    ))}
                  </span>
                  <span>
                    <span className="db-status" style={{ color: ST[c.tone][1] }}>
                      {c.status}
                    </span>
                    {c.tag && <span className="db-tag">{c.tag}</span>}
                  </span>
                </Link>
              ),
            )}
          </div>
        </section>
      </div>

      <div className="db-grid3">
        {show('cal') && (
          <section className="db-card" style={{ gap: 10 }}>
            <div className="db-head mid">
              <h2 className="db-h2">{t('Calendrier')}</h2>
              <span className="db-calnav">
                <button className="rb db-hidecompact" type="button" aria-label={t('Mois précédent')} onClick={() => shift(-1)}>
                  <Svg d="m15 6-6 6 6 6" size={12} width={2.4} />
                </button>
                <span>{monthLabel}</span>
                <button className="rb db-hidecompact" type="button" aria-label={t('Mois suivant')} onClick={() => shift(1)}>
                  <Svg d={I.chev} size={12} width={2.4} />
                </button>
              </span>
            </div>
            <div className="db-cal wd" aria-hidden="true">
              {weekInitials(lang).map((d, i) => (
                <span key={i}>{d}</span>
              ))}
            </div>
            <div className="db-cal">
              {days.map((d) => (
                <span key={d.key} className={d.cls}>
                  {d.n}
                </span>
              ))}
            </div>
            <div className="db-legend">
              <span>
                <i style={{ background: '#2F6BFF' }} />
                {t('Consultation')}
              </span>
              <span>
                <i style={{ background: '#7C3AED' }} />
                {t('Intervention')}
              </span>
            </div>
          </section>
        )}

        {show('msg') && (
          <section className="db-card" style={{ gap: 8 }}>
            <div className="db-head mid" style={{ marginBottom: 2 }}>
              <h2 className="db-h2">{t('Messages')}</h2>
              <Link href={base.messagesHref} style={{ fontSize: 12, fontWeight: 600 }}>
                {t('Tout voir')}
              </Link>
            </div>
            {home.messages.length === 0 && <p className="db-empty">{t('Rien ici pour le moment.')}</p>}
            {home.messages.map((m, i) => (
              <Link key={i} className={`db-msg${m.unread ? ' on' : ''}`} href={m.href}>
                <span className="db-ico" style={{ background: RUBRIC[m.rubric].color }}>
                  <Svg d={I[m.rubric]} size={14} stroke="#fff" width={2} />
                </span>
                <span>
                  <span>
                    <b className="one">{m.who}</b>
                    <time>{m.at}</time>
                  </span>
                  <small className="one">{m.text}</small>
                </span>
              </Link>
            ))}
          </section>
        )}

        {show('hist') && (
          <section className="db-card" style={{ gap: 8 }}>
            <div className="db-head mid">
              <h2 className="db-h2">{t('Historique')}</h2>
              {history.length > 0 && (
                <button className="db-link" type="button" onClick={clearHist}>
                  {t('Tout effacer')}
                </button>
              )}
            </div>
            <div className="db-htabs db-hidecompact">
              {(
                [
                  ['all', L('Tout')],
                  ['search', L('Recherches')],
                  ['view', L('Fiches vues')],
                ] as const
              ).map(([k, label]) => (
                <button key={k} type="button" aria-pressed={hf === k} onClick={() => setHf(k)}>
                  {t(label)}
                </button>
              ))}
            </div>
            <div>
              {hist.slice(0, 6).map((h) => (
                <div key={h.id} className="db-hist">
                  <span>
                    <Svg d={h.k === 'search' ? I.search : I.eye} size={12} width={2} />
                  </span>
                  <Link className="one" href={h.href}>
                    {h.text}
                  </Link>
                  <time>{hhmm(h.at, lang, t)}</time>
                  <button type="button" aria-label={t('Effacer {x}', { x: h.text })} onClick={() => removeHist(h.id)}>
                    <Svg d={I.x} size={11} width={2.4} />
                  </button>
                </div>
              ))}
            </div>
            {hist.length === 0 && <p className="db-muted" style={{ margin: 0, padding: '12px 0', borderTop: '1px solid var(--line)' }}>{t('Historique vide. Vos recherches et fiches vues s’afficheront ici.')}</p>}
          </section>
        )}
      </div>

      {show('near') && near.length > 0 && (
        <section className="db-card db-nearcard">
          <div className="db-head">
            <h2 className="db-h2">{base.wilaya.name ? t('Près de vous à {ville}', { ville: base.wilaya.name }) : t('Près de vous')}</h2>
            <Link href="/mon-compte/parametres?ecran=prefs" style={{ fontSize: 12, fontWeight: 600 }}>
              <span className="db-hidecompact">{t('Changer de ville')}</span>
              <span className="db-onlycompact">{t('Changer')}</span>
            </Link>
          </div>
          <div className="db-near">
            {near.map((p) => (
              <Link key={p.href} className="db-place it" href={p.href} style={{ background: RUBRIC[p.rubric].tint }}>
                <span className="db-ico" style={{ background: RUBRIC[p.rubric].color }}>
                  <Svg d={I[p.rubric]} size={15} stroke="#fff" />
                </span>
                <span>
                  <b className="one">{p.name}</b>
                  <small className="one">{p.meta}</small>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
