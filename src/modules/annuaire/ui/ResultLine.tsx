import Link from '@/platform/ui/Link'
import { Icon, iconMetier, iconTone } from '@/platform/ui/Icon'
import { serverTx } from '@/platform/i18n/site'
import type { PlaceLine } from '../queries'
import { PLACE_STATUS } from './PlaceRow'

/**
 * Adresse dans une page de résultats (exemple A validé par Rad, 23 déc. 2026) : le nom, le métier et la ville, l’adresse et la
 * distance, puis « Appeler » et « Itinéraire ». Rien d’autre. `distance` : phrase complète (« à 300 m du centre »).
 */
export function ResultLine({ p, distance }: { p: PlaceLine; distance?: string | null }) {
  const tx = serverTx()
  const detail = [p.adresse, distance].filter(Boolean)
  const icon = iconMetier(p.metier)
  return (
    <article className="rl">
      <span className="rl-icon" style={{ ['--ic' as string]: iconTone(icon) }} aria-hidden="true">
        <Icon name={icon} />
      </span>
      <Link className="rl-main" href={`/adresses/${p.slug}`}>
        <h3 dir="auto">{p.titre}</h3>
        <p className="rl-type">
          {tx(p.metier)} · <bdi>{p.ville}</bdi>
          {(p.statut === 'verified' || p.statut === 'labelled') && (
            <>
              {' · '}
              <b>{tx(PLACE_STATUS[p.statut])}</b>
            </>
          )}
        </p>
        {detail.length > 0 && (
          <p>
            {p.adresse && <bdi>{p.adresse}</bdi>}
            {p.adresse && distance && <span className="rl-sep"> · </span>}
            {distance && <span className="rl-away">{distance}</span>}
          </p>
        )}
      </Link>
      {(p.tel || p.itineraire) && (
        <span className="rl-actions">
          {p.tel && (
            <a className="is-primary" href={`tel:${p.tel}`} aria-label={tx('Appeler {name}', { name: p.titre })}>
              {tx('Appeler')}
            </a>
          )}
          {p.itineraire && (
            <a href={p.itineraire} target="_blank" rel="noreferrer" aria-label={tx('Itinéraire vers {name}', { name: p.titre })}>
              {tx('Itinéraire')}
            </a>
          )}
        </span>
      )}
    </article>
  )
}
