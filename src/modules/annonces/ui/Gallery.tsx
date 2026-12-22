'use client'

import { useTx } from '@/platform/ui/text'
import { useState } from 'react'

/** Photos d’une annonce : une grande photo, les vignettes pour changer. */
export function Gallery({ photos, title }: { photos: { thumb: string; cover: string; alt: string }[]; title: string }) {
  const tx = useTx()
  const [i, setI] = useState(0)
  if (!photos.length) return <div className="classified-cover is-empty" aria-label={tx('{title} : pas de photo', { title })} />
  const p = photos[Math.min(i, photos.length - 1)]
  return (
    <div className="classified-gallery">
      <div className="classified-cover" role="img" aria-label={p.alt} style={{ backgroundImage: `url(${p.cover || p.thumb})` }} />
      {photos.length > 1 && (
        <div className="classified-thumbs" role="group" aria-label={tx('Photos')}>
          {photos.map((x, k) => (
            <button key={x.thumb + k} type="button" aria-label={tx('Photo {v0} sur {length}', { v0: k + 1, length: photos.length })} aria-pressed={k === i} style={{ backgroundImage: `url(${x.thumb})` }} onClick={() => setI(k)} />
          ))}
        </div>
      )}
    </div>
  )
}
