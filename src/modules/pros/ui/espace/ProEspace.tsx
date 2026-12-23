'use client'

import { useEffect, useRef, useState } from 'react'
import Link from '@/platform/ui/Link'
import { useLangRouter } from '@/platform/ui/lang'
import { DashShell } from '@/platform/shell/dashboard/Shell'
import { I, ST } from '@/platform/shell/dashboard/icons'
import { Svg } from '@/platform/shell/dashboard/Svg'
import { useT } from '@/platform/shell/dashboard/text'
import { L, makeT } from '@/platform/shell/dashboard/textCore'
import { ThreadBox } from '@/modules/membres/ui'
import { completion } from '../../ficheRules'
import { Fiche, KIND_COLOR, KIND_TINT } from './Fiche'
import type { ActItem, ProData } from './types'

export type ProPage = 'apercu' | 'act' | 'fiche' | 'stats' | 'abo'
const ROUTE: Record<ProPage, string> = { apercu: '/espace-pro', act: '/espace-pro/activite', fiche: '/espace-pro/fiche', stats: '/espace-pro/statistiques', abo: '/espace-pro/abonnement' }
const TITLE: Record<ProPage, string> = { apercu: L('Espace pro, aperçu'), act: L('Espace pro, {x}'), fiche: L('Espace pro, ma fiche'), stats: L('Espace pro, statistiques'), abo: L('Espace pro, abonnement') }

/**
 * Ligne d’activité (rendez-vous, mission, demande, échange) avec « Accepter » / « Décliner » quand c’est à décider,
 * ou les états réglables (« Non honoré » / « Honoré », « Nouveau » / « Transmis » / « Traité »), l’état actuel enfoncé.
 */
function ActRow({ a, color, tint, onOpen, open }: { a: ActItem; color: string; tint: string; onOpen?: () => void; open?: boolean }) {
  const t = useT()
  const router = useLangRouter()
  const [busy, setBusy] = useState(false)
  const [cur, setCur] = useState(a.choose?.value)
  useEffect(() => setCur(a.choose?.value), [a.choose?.value])
  const decide = async (action: 'accept' | 'decline') => {
    setBusy(true)
    const r = await fetch(a.decide!, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action }) }).catch(() => null)
    setBusy(false)
    if (r && !r.ok) window.alert((await r.json().catch(() => ({}))).error ?? t('Action impossible.'))
    router.refresh()
  }
  const choose = async (value: string) => {
    if (!a.choose || value === cur) return
    const before = cur
    setCur(value)
    setBusy(true)
    const r = await fetch(a.choose.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...(a.choose.id != null ? { id: a.choose.id } : {}), status: value }) }).catch(() => null)
    setBusy(false)
    if (!r?.ok) {
      setCur(before)
      window.alert((r ? (await r.json().catch(() => ({}))).error : null) ?? t('Action impossible.'))
    }
    router.refresh()
  }
  const inner = (
    <>
      <span className="db-lead" style={{ background: tint, color }}>
        <small>{a.top}</small>
        <b>{a.big}</b>
      </span>
      <span>
        <b className="one">{a.title}</b>
        <small className="one">{a.sub}</small>
      </span>
      {a.choose ? (
        <span className="dec state" role="group" aria-label={a.title}>
          {a.choose.opts.map(([v, l]) => (
            <button key={v} type="button" className={v === cur ? 'yes' : undefined} aria-pressed={v === cur} disabled={busy} onClick={(e) => (e.preventDefault(), choose(v))}>
              {l}
            </button>
          ))}
        </span>
      ) : a.decide ? (
        <span className="dec">
          <button type="button" disabled={busy} onClick={(e) => (e.preventDefault(), decide('decline'))}>
            {t('Décliner')}
          </button>
          <button type="button" className="yes" disabled={busy} onClick={(e) => (e.preventDefault(), decide('accept'))}>
            {t('Accepter')}
          </button>
        </span>
      ) : (
        <span className="st">
          <span className="db-status" style={{ background: ST[a.tone][0], color: ST[a.tone][1] }}>
            {a.status}
          </span>
          {a.tag && <span className="db-tag">{a.tag}</span>}
        </span>
      )}
    </>
  )
  if (a.thread)
    return (
      <button type="button" className="db-act click" aria-expanded={open} onClick={onOpen}>
        {inner}
      </button>
    )
  if (a.href && !a.decide)
    return (
      <Link className="db-act" href={a.href} style={{ color: 'var(--text)' }}>
        {inner}
      </Link>
    )
  return <div className="db-act">{inner}</div>
}

/** Espace professionnel (maquette ProEspace) : Aperçu, Activité, Ma fiche, Statistiques, Abonnement. */
export function ProEspace({ data, page, sec, picker }: { data: ProData; page: ProPage; sec?: string | null; picker?: React.ReactNode }) {
  const router = useLangRouter()
  const t = makeT(data.text)
  const tr = t
  const f = data.fiche
  const color = KIND_COLOR[f.kind]
  const tint = KIND_TINT[f.kind]
  const q = `?fiche=${f.key}`
  const actLabel = f.kind === 'sante' ? t('Agenda') : f.kind === 'services' ? t('Missions') : t('Demandes')
  const nav = [
    { key: 'apercu', label: t('Aperçu'), href: ROUTE.apercu + q, icon: I.home },
    { key: 'act', label: actLabel, href: ROUTE.act + q, icon: f.kind === 'sante' ? I.cal : f.kind === 'services' ? I.tool : I.inbox, badge: data.activity.pending },
    { key: 'fiche', label: t('Ma fiche'), href: ROUTE.fiche + q, icon: I.card },
    { key: 'stats', label: t('Statistiques'), href: ROUTE.stats + q, icon: I.chart },
    { key: 'abo', label: t('Abonnement'), href: ROUTE.abo + q, icon: I.star },
  ]
  const [sw, setSw] = useState(false)
  const swRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!sw) return
    const close = (e: MouseEvent) => !swRef.current?.contains(e.target as Node) && setSw(false)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [sw])
  const [agenda, setAgenda] = useState(false)
  useEffect(() => {
    try {
      setAgenda(localStorage.getItem(`dalil-agenda-${f.id}`) === '1')
    } catch {}
  }, [f.id])
  const todosAll = data.todos.map((t) => (t.key === 'agenda' ? { ...t, done: agenda } : t))
  const pct = f.kind === 'sante' ? completion(todosAll) : data.pct
  const left = todosAll.filter((t) => !t.done)
  const [todoAll, setTodoAll] = useState(false)
  const todos = todoAll ? [...left, ...todosAll.filter((t) => t.done)] : left.slice(0, 6)
  const [tab, setTab] = useState(data.activity.tabs[0][0])
  const [openThread, setOpenThread] = useState<string | null>(null)
  const actList = data.activity.items.filter((i) => tab === 'all' || i.tab === tab)
  const [period, setPeriod] = useState<'m' | 'a'>('m')
  const [ask, setAsk] = useState<string | null>(null)
  const [sponsorMsg, setSponsorMsg] = useState('')
  const goFiche = (s?: string) => router.push(`${ROUTE.fiche}${q}${s ? `&section=${s}` : ''}`)
  const kitOk = f.verified
  const fmt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const max = Math.max(1, ...data.bars)
  const kpiGrid = (
    <div className="db-kpis">
      {data.kpis.map((k) => (
        <div key={k.label} className="db-kpi">
          <small>
            <i style={{ background: k.color }} />
            {k.label}
          </small>
          <b>{k.value}</b>
          <span style={{ color: k.dFg }}>{k.delta}</span>
        </div>
      ))}
    </div>
  )
  const sponsor = async (kind: 'a-la-une' | 'remontee') => {
    if (!window.confirm(kind === 'a-la-une' ? t('À la une') : t('Remontée'))) return
    const r = await fetch('/api/pro/sponsoring', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ collection: f.collection, id: f.id, kind }) }).catch(() => null)
    const d = r ? await r.json().catch(() => ({})) : {}
    setSponsorMsg(r?.ok ? (d.message ?? '') : (d.error ?? t('Demande impossible.')))
  }

  return (
    <DashShell variant="pro" nav={nav} active={page} messages={{ href: data.messagesHref, unread: data.me.unread }} avatar={{ initial: data.me.initial, photo: data.me.photo, href: '/mon-compte', label: t('Mon espace particulier') }} look={data.me.look} text={data.text}>
      <h1 className="sr">{t(TITLE[page], { x: actLabel.toLowerCase() })}</h1>
      <div className="db-ficherow" ref={swRef}>
        <button className="db-switcher rb" type="button" aria-expanded={sw} aria-label={t('Changer de fiche')} onClick={() => setSw(!sw)}>
          <i style={{ background: color }}>{f.initial}</i>
          <span>
            <b className="one">{f.name}</b>
            <small>{f.kindLabel}</small>
          </span>
          <Svg d={I.down} size={14} width={2} />
        </button>
        {sw && (
          <div className="db-fiches">
            <small>{t('Mes fiches')}</small>
            {data.fiches.map((x) => (
              <Link key={x.key} href={`${ROUTE[page]}?fiche=${x.key}`} aria-current={x.key === f.key ? 'true' : undefined} onClick={() => setSw(false)}>
                <i style={{ background: KIND_COLOR[x.kind] }}>{x.initial}</i>
                <span>
                  <b className="one">{x.name}</b>
                  <small className="db-muted" style={{ fontSize: 11 }}>
                    {x.kindLabel}
                  </small>
                </span>
              </Link>
            ))}
            <Link className="more" href="/inscrire">
              {t('Inscrire une autre activité')}
            </Link>
          </div>
        )}
        <span>
          <Link href={f.path}>
            <Svg d={I.eye} size={13} width={2} />
            {t('Voir ma page')}
          </Link>
          <Link className="db-hidecompact" href="/mon-compte">
            {t('Mon espace particulier')}
          </Link>
        </span>
      </div>

      {page === 'apercu' && (
        <>
          <div className="db-row">
            <section className="db-card db-fcard">
              <div className="db-fid">
                <i style={{ background: color }}>{f.initial}</i>
                <span>
                  <b className="one">{f.name}</b>
                  <small className="one">{f.meta}</small>
                  <em>
                    <span style={{ background: f.plan === 'gratuit' ? 'var(--row)' : 'var(--musulmane)', color: f.plan === 'gratuit' ? 'var(--muted)' : '#0b6b3c' }}>{f.plan === 'gratuit' ? t('Gratuit') : f.noAds ? (f.plan === 'pro' ? 'Pro' : 'Premium') : t('Partenaire')}</span>
                    <span style={{ background: 'var(--row)', color: 'var(--muted)', fontWeight: 600 }}>{f.verified ? t('Vérifiée') : t('Vérification à faire')}</span>
                    {f.tag && <small className="db-tag" style={{ alignSelf: 'center' }}>{f.tag}</small>}
                  </em>
                </span>
              </div>
              <div className="db-pct">
                <span>
                  <b>{t('Fiche complète à {n} %', { n: pct })}</b>
                  <button className="db-link" type="button" onClick={() => goFiche(left[0]?.sec)}>
                    {t('Compléter')}
                  </button>
                </span>
                <span className="db-bar">
                  <span style={{ width: `${pct}%`, background: color }} />
                </span>
              </div>
              <div className="db-quick">
                {(
                  [
                    [t('Modifier\nma fiche'), I.edit, ROUTE.fiche + q],
                    [t('Voir\nma page'), I.eye, f.path],
                    [t('Partager\nma fiche'), I.qr, '#partager'],
                    [t('Mettre\nen avant'), I.rocket, ROUTE.abo + q],
                  ] as const
                ).map(([label, icon, href], i) => (
                  <Link key={label} href={href}>
                    <i style={{ background: i === 0 ? color : tint }}>
                      <Svg d={icon} size={17} stroke={i === 0 ? '#fff' : color} />
                    </i>
                    {label}
                  </Link>
                ))}
              </div>
            </section>
            <section className="db-card db-acts">
              <div className="db-head">
                <h2 className="db-h2">{data.activity.title}</h2>
                <Link href={ROUTE.act + q} style={{ fontSize: 12, fontWeight: 600 }}>
                  {t('Tout voir')}
                </Link>
              </div>
              {data.activity.items.filter((i) => i.tab === data.activity.tabs[0][0] || data.activity.tabs[0][0] === 'all').slice(0, 3).map((a) => (
                <ActRow key={a.id} a={a} color={color} tint={tint} />
              ))}
              {!data.activity.items.some((i) => i.tab === data.activity.tabs[0][0] || data.activity.tabs[0][0] === 'all') && <p className="db-empty">{t('Rien ici pour le moment.')}</p>}
            </section>
          </div>
          <div className="db-row">
            <section className="db-card" style={{ flex: '2 1 560px' }}>
              <div className="db-head">
                <h2 className="db-h2">{t('Les 30 derniers jours')}</h2>
                <Link href={ROUTE.stats + q} style={{ fontSize: 12, fontWeight: 600 }}>
                  {t('Détails')}
                </Link>
              </div>
              {kpiGrid}
            </section>
            <section className="db-card db-subcard">
              <div className="db-head mid">
                <h2 className="db-h2">{t('Abonnement')}</h2>
                <span>{data.sub.status}</span>
              </div>
              <b>{data.sub.plan}</b>
              <small>{data.sub.dates}</small>
              <em>{f.noAds ? t('Un abonnement n’achète ni place, ni vérification.') : t('Un abonnement apporte la mention « Partenaire » ; il n’achète jamais la vérification.')}</em>
              <button type="button" onClick={() => router.push(ROUTE.abo + q)}>
                {data.sub.cta}
              </button>
            </section>
          </div>
          <div className="db-row">
            <section className="db-card" style={{ flex: '2 1 560px', gap: 8 }}>
              <div className="db-head">
                <h2 className="db-h2">{t('À ne pas oublier')}</h2>
                <span className="db-muted">{left.length ? t('{n} à faire sur {total}', { n: left.length, total: todosAll.length }) : t('Tout est fait')}</span>
              </div>
              <div className="db-todos">
                {todos.map((x) => (
                  <button key={x.key} type="button" className={`db-todo${x.done ? ' done' : ''}`} onClick={() => goFiche(x.sec)}>
                    <span className={`db-check${x.done ? ' on' : ''}`}>{x.done && <Svg d={I.check} size={10} stroke="#fff" width={3.4} />}</span>
                    <span>
                      <b className="one">{tr(x.label)}</b>
                      <small className="one">{x.section === x.label ? tr('Ma fiche') : `${tr('Ma fiche')} › ${tr(x.section)}`}</small>
                    </span>
                  </button>
                ))}
              </div>
              <button className="db-link" type="button" style={{ alignSelf: 'flex-start' }} onClick={() => setTodoAll(!todoAll)}>
                {todoAll ? t('Voir seulement ce qui reste') : t('Voir les {n} points', { n: todosAll.length })}
              </button>
            </section>
            <section className="db-card db-share" id="partager" style={{ flex: '1 1 300px', gap: 10 }}>
              <h2 className="db-h2">{t('Partager ma fiche')}</h2>
              <span className="db-muted" style={{ color: kitOk ? 'var(--text)' : undefined }}>
                {kitOk ? t('Votre fiche est vérifiée : téléchargez le kit « Vérifié sur DALIL ».') : t('Le kit « Vérifié sur DALIL » s’ouvre après la vérification de votre fiche.')}
              </span>
              <span>
                <a href={`/@${f.slug}`} target="_blank" rel="noopener noreferrer">
                  {t('Lien court')} /@{f.slug}
                </a>
                <a href={`/api/kit/${f.collection}/${f.slug}?format=qr`} download aria-disabled={!kitOk}>
                  {t('QR code')}
                </a>
                <a href={`/api/kit/${f.collection}/${f.slug}?format=visuel`} download aria-disabled={!kitOk}>
                  {t('Visuel Instagram')}
                </a>
              </span>
            </section>
          </div>
        </>
      )}

      {page === 'act' && (
        <div className="db-split">
          <section className="db-card" style={{ flex: '2 1 520px' }}>
            <div role="tablist" aria-label={t('Filtrer')} className="sx" style={{ display: 'flex', gap: 6, overflowX: 'auto' }}>
              {data.activity.tabs.map(([k, l]) => (
                <button key={k} className="db-tab" style={{ height: 32, padding: '0 12px' }} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
                  {l}
                  <small>{data.activity.items.filter((i) => k === 'all' || i.tab === k).length}</small>
                </button>
              ))}
            </div>
            {actList.map((a) => (
              <div key={a.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <ActRow a={a} color={color} tint={tint} open={openThread === a.id} onOpen={() => setOpenThread(openThread === a.id ? null : a.id)} />
                {a.thread && openThread === a.id && <ThreadBox thread={{ sys: [], get: a.thread.get, post: a.thread.post, key: 'body', compose: a.thread.compose }} />}
              </div>
            ))}
            {actList.length === 0 && <p className="db-empty">{t('Rien ici pour le moment.')}</p>}
          </section>
          <aside className="db-card db-side">
            <h2 className="db-h2" style={{ marginBottom: 2 }}>
              {t('Réglages rapides')}
            </h2>
            {data.activity.side.map((r) => (
              <button key={r.label} type="button" className="db-sitem" onClick={() => (r.sec ? goFiche(r.sec) : r.tab && setTab(r.tab))}>
                <span>
                  <b className="one">{r.label}</b>
                  <small className="one">{r.hint}</small>
                </span>
                <Svg d={I.chev} size={14} width={2} />
              </button>
            ))}
          </aside>
        </div>
      )}

      {page === 'fiche' && <Fiche data={data} initialSec={sec} />}

      {page === 'stats' && (
        <>
          <section className="db-card">
            <h2 className="db-h2">{t('Vues de ma fiche, 30 derniers jours')}</h2>
            {kpiGrid}
            <div className="db-chart" role="img" aria-label={t('Vues par jour sur 30 jours')}>
              {data.bars.map((b, i) => (
                <span key={i} style={{ height: `${Math.max(2, Math.round((b / max) * 100))}%`, background: i === data.bars.length - 1 ? color : tint }} title={String(b)} />
              ))}
            </div>
            <div className="db-axis">
              {data.axis.map((a) => (
                <span key={a}>{a}</span>
              ))}
            </div>
          </section>
          <section className="db-card" style={{ gap: 10 }}>
            <h2 className="db-h2">{t('Comment les clients vous contactent')}</h2>
            {data.split.map((s, i) => (
              <div key={s.label} className="db-splitbar">
                <b>{s.label}</b>
                <span>
                  <span style={{ width: `${s.pct}%`, background: ['#0F9D58', '#38d181', '#EA580C'][i] }} />
                </span>
                <span>{s.pct} %</span>
              </div>
            ))}
          </section>
          <section className="db-card" style={{ gap: 10 }}>
            <h2 className="db-h2">{t('Photos')}</h2>
            <div className="db-pviews" style={{ ['--fc' as string]: color, ['--ft' as string]: tint }}>
              {data.photos.map((p, i) => (
                <div key={p.id}>
                  <span className={`db-photo${i === 0 ? ' cover' : ''}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt="" />
                    {i === 0 && <span className="cv">{t('Couverture')}</span>}
                  </span>
                  <span>
                    <b className="one">{i === 0 ? t('Photo de couverture') : t('Photo')}</b>
                    <small>{t('{n} vues', { n: fmt(p.views) })}</small>
                  </span>
                </div>
              ))}
            </div>
            {data.photos.length === 0 && (
              <button className="db-link" type="button" style={{ alignSelf: 'flex-start' }} onClick={() => goFiche('photos')}>
                {t('Ajouter une photo')}
              </button>
            )}
          </section>
        </>
      )}

      {page === 'abo' && (
        <>
          <section className="db-card" style={{ ['--fc' as string]: color, ['--ft' as string]: tint }}>
            <div className="db-head mid" style={{ flexWrap: 'wrap' }}>
              <h2 className="db-h2">{t('Choisir ma formule')}</h2>
              <span className="db-seg" role="radiogroup" aria-label={t('Période')} style={{ border: 0, background: 'var(--row)' }}>
                {(
                  [
                    ['m', L('Mensuel')],
                    ['a', L('Annuel')],
                  ] as const
                ).map(([k, l]) => (
                  <button key={k} type="button" role="radio" aria-checked={period === k} style={{ height: 30, fontSize: 12 }} onClick={() => setPeriod(k)}>
                    {t(l)}
                  </button>
                ))}
              </span>
            </div>
            <span className="db-muted">{period === 'a' ? t('Annuel : {n} mois offerts.', { n: data.free }) : t('Mensuel : sans engagement, à renouveler chaque mois.')}</span>
            <div className="db-plans">
              {data.plans.map((p) => {
                const cur = f.plan === p.code
                return (
                  <div key={p.code} className={`db-plan${cur ? ' cur' : ''}`}>
                    <span>
                      <b>{p.name}</b>
                      {cur && <small>{t('Actuelle')}</small>}
                    </span>
                    <strong>{period === 'a' ? p.year : p.month}</strong>
                    {p.feats.map((x) => (
                      <em key={x}>
                        <Svg d={I.check} size={12} stroke="#0F9D58" width={3} />
                        {x}
                      </em>
                    ))}
                    <button type="button" disabled={cur || p.code === 'gratuit'} onClick={() => setAsk(p.code)}>
                      {cur ? t('Formule actuelle') : p.code === 'gratuit' ? t('Revenir au gratuit') : t('Demander l’abonnement')}
                    </button>
                  </div>
                )
              })}
            </div>
            <span className="db-muted" style={{ fontSize: 11 }}>
              {t('Paiement : payer en ligne avec Chargily, ou envoyer un reçu avec la référence de la transaction. L’équipe DALIL valide l’abonnement.')}
            </span>
            {ask && picker}
          </section>
          <div className="db-row">
            <section className="db-card" style={{ flex: '1 1 320px', gap: 8 }}>
              <h2 className="db-h2">{t('Mise en avant')}</h2>
              <span className="db-muted">{f.noAds ? t('La publicité est interdite à votre profession : aucune place ne s’achète. Votre fiche, vos coordonnées et votre agenda restent visibles de tous.') : t('Votre fiche passe en tête des résultats, toujours marquée « Sponsorisé ».')}</span>
              {!f.noAds && <div className="db-kv">
                {(
                  [
                    ['a-la-une', L('À la une')],
                    ['remontee', L('Remontée')],
                  ] as const
                ).map(([k, l]) => (
                  <button key={k} type="button" className="db-sitem" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }} onClick={() => sponsor(k)}>
                    <b>{t(l)}</b>
                    <small>{t('Tarif sur demande')}</small>
                  </button>
                ))}
              </div>}
              {sponsorMsg && (
                <span className="db-muted" role="status">
                  {sponsorMsg}
                </span>
              )}
            </section>
            <section className="db-card" style={{ flex: '1 1 320px', gap: 6 }}>
              <h2 className="db-h2" style={{ marginBottom: 4 }}>
                {t('Historique')}
              </h2>
              {data.history.map((h, i) => (
                <div key={i} className="db-hrow">
                  <span>
                    <b>{h.plan}</b>
                    <small>{h.dates}</small>
                  </span>
                  <span className="db-status" style={{ background: ST[h.tone][0], color: ST[h.tone][1], fontSize: 10.5 }}>
                    {h.status}
                  </span>
                </div>
              ))}
              {data.history.length === 0 && <p className="db-muted" style={{ margin: 0, padding: '8px 0', borderTop: '1px solid var(--line)' }}>{t('Aucun abonnement pour cette fiche.')}</p>}
            </section>
          </div>
        </>
      )}
    </DashShell>
  )
}
