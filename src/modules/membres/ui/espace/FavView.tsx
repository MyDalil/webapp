'use client'

import { useState } from 'react'
import Link from '@/platform/ui/Link'
import { I, RUBRIC, type RubricKey } from '@/platform/shell/dashboard/icons'
import { Svg } from '@/platform/shell/dashboard/Svg'
import { useT } from '@/platform/shell/dashboard/text'
import type { Fav, FavList } from './types'

const ORDER: RubricKey[] = ['sante', 'services', 'annonces', 'musulmane', 'decouvrir', 'vivre']
type Saved = { collections?: { id: number; name: string }[]; items?: { collectionId: number; favoriteId: number }[] }
const send = async (method: string, body: unknown): Promise<Saved | null> => {
  const r = await fetch('/api/collections', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null)
  return r && r.ok ? ((await r.json().catch(() => null)) as Saved | null) : null
}
/** Listes renvoyées par /api/collections, au format de l’écran. */
const toLists = (d: Saved): FavList[] => (d.collections ?? []).map((c) => ({ id: c.id, name: c.name, favs: (d.items ?? []).filter((i) => i.collectionId === c.id).map((i) => i.favoriteId) }))

/**
 * Mes favoris (maquette RendezVous, page « fav ») : filtres par univers, cœurs à retirer, « Mes listes » complètes :
 * ouvrir une liste (ses fiches dans la grille), ajouter une fiche à une liste, la retirer, renommer, supprimer la liste.
 * Libellés existants de DALIL (ancien espace membre) : « Ajouter à une liste », « Retirer de cette liste », « Supprimer cette liste ».
 */
export function FavView({ favs: initial, lists: initialLists }: { favs: Fav[]; lists: FavList[] }) {
  const t = useT()
  const [favs, setFavs] = useState(initial)
  const [lists, setLists] = useState(initialLists)
  const [filter, setFilter] = useState<'all' | RubricKey>('all')
  const [open, setOpen] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState('')
  const list = lists.find((l) => l.id === open) ?? null
  const scope = list ? favs.filter((f) => list.favs.includes(f.id)) : favs
  const groups = ORDER.filter((r) => scope.some((f) => f.rubric === r))
  const shown = scope.filter((f) => filter === 'all' || f.rubric === filter)
  const apply = (d: Saved | null) => d && setLists(toLists(d))
  const remove = async (f: Fav) => {
    setFavs((x) => x.filter((y) => y.key !== f.key))
    setLists((ls) => ls.map((l) => ({ ...l, favs: l.favs.filter((id) => id !== f.id) })))
    const [itemType, ...rest] = f.key.split(':')
    await fetch('/api/favorites', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ itemType, itemKey: rest.join(':') }) }).catch(() => null)
  }
  const create = async () => {
    if (!name.trim()) return
    apply(await send('POST', { action: 'create', name }))
    setName('')
    setAdding(false)
  }
  const rename = async () => {
    if (!list || !name.trim()) return
    apply(await send('PATCH', { id: list.id, name }))
    setName('')
    setRenaming(false)
  }
  const drop = async () => {
    if (!list || !window.confirm(t('Supprimer cette liste ? Vos favoris seront conservés.'))) return
    apply(await send('DELETE', { id: list.id }))
    setOpen(null)
    setRenaming(false)
  }
  const addTo = async (f: Fav, listId: number) => apply(await send('POST', { action: 'add', collectionId: listId, favoriteId: f.id }))
  const takeOut = async (f: Fav) => list && apply(await send('DELETE', { id: list.id, favoriteId: f.id }))
  const pick = (id: number | null) => {
    setOpen(id)
    setFilter('all')
    setRenaming(false)
    setAdding(false)
  }
  const nameForm = (label: string, submit: () => void) => (
    <form
      className="db-compose"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <input aria-label={label} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus />
      <button type="submit" aria-label={label}>
        <Svg d={I.check} size={16} width={2.4} />
      </button>
    </form>
  )
  return (
    <>
      <h1 className="sr">{t('Mes favoris')}</h1>
      <div className="db-topbar">
        <div role="tablist" aria-label={t('Filtrer')} className="sx">
          {(['all', ...groups] as ('all' | RubricKey)[]).map((g) => (
            <button
              key={g}
              className="db-tab"
              type="button"
              role="tab"
              aria-selected={filter === g}
              onClick={() => {
                setFilter(g)
                if (g === 'all' && filter === 'all') pick(null)
              }}
            >
              {g === 'all' ? (list ? list.name : t('Tout')) : t(RUBRIC[g].label)}
              <small>{scope.filter((f) => g === 'all' || f.rubric === g).length}</small>
            </button>
          ))}
        </div>
        <Link className="db-btn" href="/annuaire">
          <Svg d={I.plus} size={13} width={2.2} />
          {t('Explorer l’annuaire')}
        </Link>
      </div>
      <div className="db-split" style={{ gap: 16 }}>
        <div className="db-favs">
          {shown.map((f) => {
            const others = lists.filter((l) => !l.favs.includes(f.id))
            return (
              <div key={f.key} className="db-fav" style={{ background: RUBRIC[f.rubric].tint }}>
                <span>
                  <span className="db-ico" style={{ background: RUBRIC[f.rubric].color }}>
                    <Svg d={I[f.rubric]} size={15} stroke="#fff" />
                  </span>
                  <button className="heart" type="button" aria-label={t('Retirer {nom} des favoris', { nom: f.name })} onClick={() => remove(f)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d={I.heart} />
                    </svg>
                  </button>
                </span>
                <Link className="one" href={f.href}>
                  {f.name}
                </Link>
                <small className="one">{f.meta}</small>
                <span>
                  <Link href={f.href}>{t('Voir la fiche')}</Link>
                  {f.second && (f.second.href.startsWith('http') ? <a href={f.second.href} target="_blank" rel="noopener noreferrer">{t(f.second.label)}</a> : <Link href={f.second.href}>{t(f.second.label)}</Link>)}
                  {list ? (
                    <button type="button" onClick={() => takeOut(f)}>
                      {t('Retirer de cette liste')}
                    </button>
                  ) : (
                    others.length > 0 && (
                      <select aria-label={t('Ajouter {nom} à une liste', { nom: f.name })} value="" onChange={(e) => e.target.value && addTo(f, Number(e.target.value))}>
                        <option value="">{t('Ajouter à une liste')}</option>
                        {others.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                      </select>
                    )
                  )}
                </span>
              </div>
            )
          })}
          {shown.length === 0 && <div className="db-empty" style={{ gridColumn: '1/-1', padding: 28, borderRadius: 22, fontSize: 14 }}>{list ? t('Rien ici pour le moment.') : t('Aucun favori ici. Le bouton « Enregistrer » d’une fiche les garde dans cette page.')}</div>}
        </div>
        <aside className="db-card db-lists">
          <h2 className="db-h2">{t('Mes listes')}</h2>
          <p>{t('Rangez vos adresses par projet : une sortie, un déménagement, une installation.')}</p>
          {lists.length > 0 && (
            <ul>
              {lists.map((l) => (
                <li key={l.id} aria-current={l.id === open ? 'true' : undefined}>
                  <button type="button" className="one" aria-pressed={l.id === open} onClick={() => pick(l.id === open ? null : l.id)}>
                    {l.name}
                  </button>
                  <small className="db-muted">{l.favs.length}</small>
                </li>
              ))}
            </ul>
          )}
          {list && (renaming ? nameForm(t('Renommer'), () => void rename()) : (
            <span className="db-listact">
              <button
                className="db-link"
                type="button"
                onClick={() => {
                  setName(list.name)
                  setRenaming(true)
                }}
              >
                {t('Renommer')}
              </button>
              <button className="db-link" type="button" style={{ color: 'var(--danger)' }} onClick={() => void drop()}>
                {t('Supprimer cette liste')}
              </button>
            </span>
          ))}
          {adding ? (
            nameForm(t('Créer une liste'), () => void create())
          ) : (
            <button
              className="new rb"
              type="button"
              onClick={() => {
                setName('')
                setRenaming(false)
                setAdding(true)
              }}
            >
              {t('Créer une liste')}
            </button>
          )}
        </aside>
      </div>
    </>
  )
}
