'use client'

import { useState, type ReactNode } from 'react'
import { useTx } from './text'

/**
 * Filtres secondaires d’une recherche (24 déc. 2026) : repliés au téléphone derrière un bouton, visibles à l’ordinateur.
 * `active` : nombre de filtres repliés déjà réglés ; ils s’ouvrent d’office pour rester visibles.
 */
export function MoreFilters({ active = 0, children }: { active?: number; children: ReactNode }) {
  const tx = useTx()
  const [open, setOpen] = useState(active > 0)
  return (
    <>
      <button type="button" className="more-filters" aria-expanded={open} aria-controls="more-filters" onClick={() => setOpen(!open)}>
        {tx('Filtres')}
        {active > 0 && <b>{active}</b>}
      </button>
      <div id="more-filters" className={`more-filters-fields${open ? ' is-open' : ''}`}>
        {children}
      </div>
    </>
  )
}
