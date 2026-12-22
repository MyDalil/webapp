'use client'

import { useTx } from '@/platform/ui/text'
import { useEffect, useRef, useState } from 'react'
import { sendMetric } from '@/platform/metrics/beacon'

/** `placeholder` : image `data:` floue posée en fond, recouverte par la photo une fois chargée. */
export type GalleryPhoto = { url: string; alt: string; credit?: string | null; href?: string | null; placeholder?: string | null; mediaId?: number | null }

/**
 * Galerie de fiche (modèle commun, validé par Rad le 2026-10-26) : grande photo 4:3, flèches, compteur,
 * vignettes, glissement au doigt ; le crédit de la photo affichée reste toujours lisible sous l’image.
 */
export function PhotoGallery({ photos, title }: { photos: GalleryPhoto[]; title: string }) {
  const tx = useTx()
  const [i, setI] = useState(0)
  const start = useRef<number | null>(null)
  // Vue par photo (une fois par photo affichée et par page) : statistiques du professionnel.
  const seen = useRef(new Set<number>())
  const shown = photos[Math.min(i, Math.max(0, photos.length - 1))]?.mediaId
  useEffect(() => {
    if (!shown || seen.current.has(shown)) return
    seen.current.add(shown)
    sendMetric({ collection: 'media', id: shown }, 'view')
  }, [shown])
  if (!photos.length)
    return (
      <figure className="pg">
        <div className="pg-main is-empty" role="img" aria-label={tx('{title} : pas encore de photo', { title })} />
      </figure>
    )
  const n = photos.length
  const p = photos[Math.min(i, n - 1)]
  const go = (d: number) => setI((x) => (x + d + n) % n)
  return (
    <figure className="pg">
      <div
        className="pg-main"
        style={p.placeholder ? { backgroundImage: `url(${p.placeholder})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
        onTouchStart={(e) => (start.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (start.current == null) return
          const dx = e.changedTouches[0].clientX - start.current
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1)
          start.current = null
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.url} alt={p.alt || title} />
        {n > 1 && (
          <>
            <button type="button" className="pg-arrow is-prev" aria-label={tx('Photo précédente')} onClick={() => go(-1)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="m15 6-6 6 6 6" />
              </svg>
            </button>
            <button type="button" className="pg-arrow is-next" aria-label={tx('Photo suivante')} onClick={() => go(1)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </button>
            <span className="pg-count">
              {i + 1} / {n}
            </span>
          </>
        )}
      </div>
      <figcaption className="pg-foot">
        {n > 1 && (
          <span className="pg-thumbs" role="group" aria-label={tx('Photos')}>
            {photos.slice(0, 8).map((x, k) => (
              <button key={x.url} type="button" aria-label={tx('Photo {v0} sur {n}', { v0: k + 1, n })} aria-pressed={k === i} style={{ backgroundImage: `url(${x.url})` }} onClick={() => setI(k)} />
            ))}
          </span>
        )}
        {p.credit && (
          <small className="pg-credit">
            {p.href ? (
              <a href={p.href} target="_blank" rel="noopener">
                {p.credit}
              </a>
            ) : (
              p.credit
            )}
          </small>
        )}
      </figcaption>
    </figure>
  )
}

