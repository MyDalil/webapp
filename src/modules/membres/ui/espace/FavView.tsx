'use client'

import { useState } from 'react'
import Link from '@/platform/ui/Link'
import { I, RUBRIC, type RubricKey } from '@/platform/shell/dashboard/icons'
import { Svg } from '@/platform/shell/dashboard/Svg'
import type { Fav } from './types'

const ORDER: RubricKey[] = ['sante', 'services', 'annonces', 'musulmane', 'decouvrir', 'vivre']

/** Mes favoris (maquette RendezVous, page « fav ») : filtres par univers, cœurs à retirer, « Mes listes ». */
export function FavView({ favs: initial, lists: initialLists }: { favs: Fav[]; lists: { id: number; name: string; count: number }[] }) {
  const [favs, setFavs] = useState(initial)
  const [lists, setLists] = useState(initialLists)
  const [filter, setFilter] = useState<'all' | RubricKey>('all')
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const groups = ORDER.filter((r) => favs.some((f) => f.rubric === r))
  const shown = favs.filter((f) => filter === 'all' || f.rubric === filter)
  const remove = async (f: Fav) => {
    setFavs((x) => x.filter((y) => y.key !== f.key))
    const [itemType, ...rest] = f.key.split(':')
    await fetch('/api/favorites', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ itemType, itemKey: rest.join(':') }) }).catch(() => null)
  }
  const create = async () => {
    if (!name.trim()) return
    const r = await fetch('/api/collections', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'create', name }) }).catch(() => null)
    const d = r && r.ok ? await r.json().catch(() => ({})) : null
    const created = (d?.collections as { id: number; name: string }[] | undefined)?.at(-1)
    if (created) setLists((l) => [...l, { id: created.id, name: created.name, count: 0 }])
    setName('')
    setAdding(false)
  }
  return (
    <>
      <h1 className="sr">Mes favoris</h1>
      <div className="db-topbar">
        <div role="tablist" aria-label="Filtrer" className="sx">
          {(['all', ...groups] as ('all' | RubricKey)[]).map((g) => (
            <button key={g} className="db-tab" type="button" role="tab" aria-selected={filter === g} onClick={() => setFilter(g)}>
              {g === 'all' ? 'Tout' : RUBRIC[g].label}
              <small>{favs.filter((f) => g === 'all' || f.rubric === g).length}</small>
            </button>
          ))}
        </div>
        <Link className="db-btn" href="/annuaire">
          <Svg d={I.plus} size={13} width={2.2} />
          Explorer l’annuaire
        </Link>
      </div>
      <div className="db-split" style={{ gap: 16 }}>
        <div className="db-favs">
          {shown.map((f) => (
            <div key={f.key} className="db-fav" style={{ background: RUBRIC[f.rubric].tint }}>
              <span>
                <span className="db-ico" style={{ background: RUBRIC[f.rubric].color }}>
                  <Svg d={I[f.rubric]} size={15} stroke="#fff" />
                </span>
                <button className="heart" type="button" aria-label={`Retirer ${f.name} des favoris`} onClick={() => remove(f)}>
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
                <Link href={f.href}>Voir la fiche</Link>
                {f.second && (f.second.href.startsWith('http') ? <a href={f.second.href} target="_blank" rel="noopener noreferrer">{f.second.label}</a> : <Link href={f.second.href}>{f.second.label}</Link>)}
              </span>
            </div>
          ))}
          {shown.length === 0 && <div className="db-empty" style={{ gridColumn: '1/-1', padding: 28, borderRadius: 22, fontSize: 14 }}>Aucun favori ici. Le bouton « Enregistrer » d&apos;une fiche les garde dans cette page.</div>}
        </div>
        <aside className="db-card db-lists">
          <h2 className="db-h2">Mes listes</h2>
          <p>Rangez vos adresses par projet : une sortie, un déménagement, une installation.</p>
          {lists.length > 0 && (
            <ul>
              {lists.map((l) => (
                <li key={l.id}>
                  <span className="one">{l.name}</span>
                  <small className="db-muted">{l.count}</small>
                </li>
              ))}
            </ul>
          )}
          {adding ? (
            <form
              className="db-compose"
              onSubmit={(e) => {
                e.preventDefault()
                void create()
              }}
            >
              <input aria-label="Créer une liste" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus />
              <button type="submit" aria-label="Créer une liste">
                <Svg d={I.check} size={16} width={2.4} />
              </button>
            </form>
          ) : (
            <button className="new rb" type="button" onClick={() => setAdding(true)}>
              Créer une liste
            </button>
          )}
        </aside>
      </div>
    </>
  )
}
