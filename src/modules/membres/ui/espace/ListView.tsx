'use client'

import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from '@/platform/ui/Link'
import { useLangRouter } from '@/platform/ui/lang'
import { I, RUBRIC, ST, type RubricKey } from '@/platform/shell/dashboard/icons'
import { Svg } from '@/platform/shell/dashboard/Svg'
import { useT } from '@/platform/shell/dashboard/text'
import { L } from '@/platform/shell/dashboard/textCore'
import type { Action, Item, Thread } from './types'

const PAGES = {
  rdv: { title: L('Mes rendez-vous'), action: [L('Prendre un rendez-vous'), '/praticiens'], key: 'sante', steps: [L('Réservé'), L('Confirmé'), L('Honoré')], groups: [['avenir', L('À venir')], ['passe', L('Passés')], ['annule', L('Annulés')]] },
  dem: { title: L('Mes demandes'), action: [L('Envoyer une demande'), '/services'], key: 'services', steps: [L('Envoyée'), L('Acceptée'), L('Terminée')], groups: [['cours', L('En cours')], ['fini', L('Terminées')]] },
  ann: { title: L('Mes annonces'), action: [L('Déposer une annonce'), '/annonces/deposer'], key: 'annonces', steps: [L('Envoyée'), L('Vérifiée'), L('Publiée')], groups: [['ligne', L('En ligne')], ['verif', L('En vérification')], ['archive', L('Archivées')]] },
} as const

type Msg = { id: number; mine?: boolean; from: string; body: string }

/** Fil d’échanges : messages système, messages reçus et envoyés, champ d’envoi quand il est permis. */
export function ThreadBox({ thread, title = L('Échanges') }: { thread: Thread; title?: string }) {
  const t = useT()
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    if (!thread.get) return setMsgs([])
    const r = await fetch(thread.get, { cache: 'no-store' }).catch(() => null)
    const d = r && r.ok ? await r.json().catch(() => ({})) : {}
    setMsgs((d.messages ?? d ?? []) as Msg[])
  }, [thread.get])
  useEffect(() => {
    void load()
  }, [load])
  const send = async () => {
    if (!thread.post || !text.trim()) return
    setBusy(true)
    setError('')
    const r = await fetch(thread.post, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ [thread.key ?? 'body']: text }) }).catch(() => null)
    const d = r ? await r.json().catch(() => ({})) : {}
    setBusy(false)
    if (!r || !r.ok) return setError(d.error ?? t('Envoi impossible.'))
    setText('')
    void load()
  }
  if (!thread.sys.length && !msgs.length && !thread.post) return null
  return (
    <div className="db-thread">
      <b>{t(title)}</b>
      {thread.sys.map((x) => (
        <span key={x} className="sys">
          {x}
        </span>
      ))}
      {msgs.map((m) => (m.from === 'system' ? <span key={m.id} className="sys">{m.body}</span> : <span key={m.id} className={m.mine ? 'me' : 'them'}>{m.body}</span>))}
      {thread.post && (
        <form
          className="db-compose"
          onSubmit={(e) => {
            e.preventDefault()
            void send()
          }}
        >
          <label className="sr" htmlFor={`compose-${thread.post}`}>
            {t(thread.compose ?? '')}
          </label>
          <input id={`compose-${thread.post}`} value={text} onChange={(e) => setText(e.target.value)} placeholder={t(thread.compose ?? '')} maxLength={2000} />
          <button type="submit" aria-label={t('Envoyer')} disabled={busy}>
            <Svg d={I.send} size={16} width={2} />
          </button>
        </form>
      )}
      {error && <span className="db-muted" role="alert">{error}</span>}
    </div>
  )
}

/** Bouton d’action : lien, ou appel d’API (annulation…) puis rafraîchissement. */
export function ActionButton({ a, onDone }: { a: Action; onDone: () => void }) {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const cls = `db-btn${a.kind === 'd' ? ' danger' : a.kind === 'g' ? ' ghost' : ''}`
  if (a.href) return a.href.startsWith('http') ? <a className={cls} href={a.href} target="_blank" rel="noopener noreferrer">{t(a.label)}</a> : <Link className={cls} href={a.href}>{t(a.label)}</Link>
  return (
    <button
      className={cls}
      type="button"
      disabled={busy}
      onClick={async () => {
        if (a.post?.confirm && !window.confirm(t(a.post.confirm))) return
        setBusy(true)
        const r = await fetch(a.post!.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(a.post!.body ?? {}) }).catch(() => null)
        setBusy(false)
        if (r && !r.ok) {
          const d = await r.json().catch(() => ({}))
          window.alert(d.error ?? t('Action impossible.'))
        }
        onDone()
      }}
    >
      {t(a.label)}
    </button>
  )
}

function Lead({ it, page, big = false }: { it: Item; page: keyof typeof PAGES; big?: boolean }) {
  const key = PAGES[page].key as RubricKey
  const grey = it.tone === 'grey'
  const bg = grey ? '#eef2ef' : page === 'rdv' ? RUBRIC[key].color : RUBRIC[key].tint
  const fg = grey ? '#5d6a64' : page === 'rdv' ? '#fff' : RUBRIC[key].color
  if (page === 'rdv')
    return (
      <span className="db-lead" style={{ background: bg, color: fg }}>
        <small>{it.day}</small>
        <b>{it.num}</b>
      </span>
    )
  return (
    <span className="db-lead icon" style={{ background: bg }}>
      <Svg d={I[key]} size={big ? 21 : 18} stroke={fg} />
    </span>
  )
}

/** Mes rendez-vous, Mes demandes, Mes annonces (maquette RendezVous) : filtres, liste et détail. */
export function ListView({ page, items }: { page: keyof typeof PAGES; items: Item[] }) {
  const cfg = PAGES[page]
  const t = useT()
  const router = useLangRouter()
  const params = useSearchParams()
  const wanted = params.get('id')
  const first = items.find((i) => i.id === wanted)
  const [filter, setFilter] = useState<string>(first?.group ?? cfg.groups.find(([g]) => items.some((i) => i.group === g))?.[0] ?? cfg.groups[0][0])
  const [sel, setSel] = useState<string | null>(first?.id ?? null)
  const [open, setOpen] = useState(Boolean(first))
  const [wait, setWait] = useState<Record<string, boolean>>(() => Object.fromEntries(items.filter((i) => i.waitlist).map((i) => [i.id, Boolean(i.waitlist?.on)])))
  const list = items.filter((i) => i.group === filter)
  const cur = list.find((i) => i.id === sel) ?? list[0]
  const color = RUBRIC[cfg.key as RubricKey].color
  const refresh = () => router.refresh()

  const toggleWait = async (it: Item) => {
    const on = !wait[it.id]
    setWait((w) => ({ ...w, [it.id]: on }))
    const r = await fetch(it.waitlist!.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ on }) }).catch(() => null)
    if (!r || !r.ok) setWait((w) => ({ ...w, [it.id]: !on }))
  }

  return (
    <>
      <h1 className="sr">{t(cfg.title)}</h1>
      {!open && (
        <div className="db-topbar">
          <div role="tablist" aria-label={t('Filtrer')} className="sx">
            {cfg.groups.map(([g, label]) => (
              <button
                key={g}
                className="db-tab"
                type="button"
                role="tab"
                aria-selected={filter === g}
                onClick={() => {
                  setFilter(g)
                  setSel(null)
                }}
              >
                {t(label)}
                <small>{items.filter((i) => i.group === g).length}</small>
              </button>
            ))}
          </div>
          <Link className="db-btn" href={cfg.action[1]}>
            <Svg d={I.plus} size={13} width={2.2} />
            {t(cfg.action[0])}
          </Link>
        </div>
      )}
      <div className="db-split">
        <div className={`db-list${open ? ' db-hidecompact' : ''}`}>
          {list.map((it) => (
            <button
              key={it.id}
              className="db-item it"
              type="button"
              aria-pressed={cur?.id === it.id}
              style={{ ['--sel' as string]: color }}
              onClick={() => {
                setSel(it.id)
                setOpen(true)
              }}
            >
              <Lead it={it} page={page} />
              <span>
                <span className="t one">{it.title}</span>
                <span className="s one">{it.sub}</span>
                <span className="m">
                  <span className="db-status" style={{ background: ST[it.tone][0], color: ST[it.tone][1] }}>
                    {it.status}
                  </span>
                  {it.tag && <span className="db-tag">{it.tag}</span>}
                </span>
              </span>
              <Svg d={I.chev} size={18} width={2} />
            </button>
          ))}
          {list.length === 0 && <p className="db-empty">{t('Rien ici pour le moment.')}</p>}
        </div>
        {cur && (
          <section className={`db-card db-detail${open ? '' : ' db-hidecompact'}`} style={{ ['--sc' as string]: color }}>
            {open && (
              <button className="db-back rb db-onlycompact" type="button" onClick={() => setOpen(false)}>
                <Svg d={I.back} size={16} width={2} />
                {t(cfg.title)}
              </button>
            )}
            <div className="db-dh">
              <Lead it={cur} page={page} big />
              <div>
                <h2>{cur.title}</h2>
                <span>{cur.sub}</span>
                <span>
                  <span className="db-status" style={{ background: ST[cur.tone][0], color: ST[cur.tone][1] }}>
                    {cur.status}
                  </span>
                  {cur.tag && <span className="db-tag">{cur.tag}</span>}
                </span>
              </div>
            </div>
            {cur.steps > 0 && (
              <div className="db-stepper" aria-label={t('Étapes')}>
                {cfg.steps.map((label, k) => (
                  <div key={label}>
                    <span className={k < cur.steps ? 'done' : k === cur.steps && cur.steps < 3 ? 'now' : ''}>
                      <i>{k < cur.steps && <Svg d={I.check} size={12} stroke="#fff" width={3.2} />}</i>
                      <em>{t(label)}</em>
                    </span>
                    {k < 2 && <span className={`line${k < cur.steps - 1 ? ' on' : ''}`} />}
                  </div>
                ))}
              </div>
            )}
            <div className="db-facts">
              {cur.facts.map((f) => (
                <div key={f.label} className="db-fact">
                  <small>{f.label}</small>
                  <b className="one">{f.value}</b>
                </div>
              ))}
            </div>
            {cur.brief && (
              <div className="db-fact">
                <small>{t('Consignes du cabinet')}</small>
                <b>{cur.brief.join(' ')}</b>
              </div>
            )}
            {cur.waitlist && (
              <div className="db-opt">
                <span>
                  <b>{t('Liste d’attente')}</b>
                  <small>{t('Informer automatiquement si un créneau se libère')}</small>
                </span>
                <button className="db-switch" type="button" role="switch" aria-checked={Boolean(wait[cur.id])} aria-label={t('Liste d’attente')} onClick={() => toggleWait(cur)}>
                  <span />
                </button>
              </div>
            )}
            {cur.thread && <ThreadBox key={cur.id} thread={cur.thread} />}
            {cur.actions.length > 0 && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {cur.actions.map((a) => (
                  <ActionButton key={a.label} a={a} onDone={refresh} />
                ))}
              </div>
            )}
            <p className="db-help">
              {t('Aide')} <Link href="/feedback">{t('Nous écrire')}</Link>
            </p>
          </section>
        )}
      </div>
    </>
  )
}
