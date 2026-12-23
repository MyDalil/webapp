import Link from '@/platform/ui/Link'
import { CategoryName, MetierName, Tx } from '@/platform/ui/text'
import { Visual } from '@/platform/ui/Visual'
import { categoryPhoto } from '../listings'
import { SaveButton } from '@/modules/membres/ui'
import { Icon, iconMetier, iconTone } from '@/platform/ui/Icon'
import { directionsUrl } from '@/platform/maps'
import { CallButton } from './Contact'
import { lazyBg } from '@/platform/ui/lazyBg'
import { tilePhoto } from '@/platform/referentiel/photos'

/** `titre` : nom écrit comme dans les résultats (« Cabinet dentaire Dr Barkat »), s’il diffère du nom de l’enseigne. */
export type PlaceRowData = { slug: string; name: string; titre?: string; metier?: string; adresse?: string; tel?: string; appel?: true; itin?: string; pos?: [number, number] | null; exact?: boolean; photo: string; category: string; city: string; status: string; sectorTitle?: string | null; sector?: string | null }

/** Sans photo du lieu : pictogramme du secteur sur sa couleur de rubrique (jamais une vignette grise). */
const SECTOR_VISUAL: Record<string, [string, string]> = {
  'mosquees-priere': ['mosque', '#006b3c'],
  'sante-soins': ['health', '#1a56db'],
  'maison-travaux': ['briefcase', '#1a56db'],
  'droit-finance-conseil': ['cash', '#1a56db'],
  'transports-mobilite': ['car', '#1a56db'],
  'bien-etre-sport': ['heart', '#1a56db'],
  'culture-nature-loisirs': ['pin', '#c2410c'],
  'restaurants-gastronomie': ['pin', '#c2410c'],
  'hebergement-sejours': ['home', '#c2410c'],
  'administrations-services-publics': ['building', '#6d28d9'],
  'education-formation': ['school', '#6d28d9'],
  'logement-immobilier': ['home', '#be185d'],
  'commerces-achats': ['grid', '#be185d'],
}
export const placeholderOf = (photo: string) => !photo || photo.includes('/images/lieu')

export const PLACE_STATUS: Record<string, string> = { spotted: 'À vérifier', checking: 'En vérification', verified: 'Vérifiée', labelled: 'Label Excellence' }

/**
 * Ligne unique d’une adresse, la même que dans les résultats de recherche (exemple A validé par Rad, 23 déc. 2026) : vraie photo ou
 * pictogramme du métier en couleur, nom, métier et ville, adresse, puis « Appeler », « Itinéraire » et le favori.
 */
export function PlaceRow({ p, distance }: { p: PlaceRowData; distance?: string | null }) {
  const metier = p.metier ?? p.category
  const icon = iconMetier(metier)
  const route = p.itin ?? (p.pos && p.exact ? directionsUrl({ position: { lat: p.pos[0], lng: p.pos[1] } }) : null)
  const title = p.titre ?? p.name
  const detail = [p.adresse, distance].filter(Boolean).join(' · ')
  return (
    <article className="rl place-row">
      {/* Le pictogramme reste sous la photo : jamais une case vide si elle tarde ou manque. */}
      <span className="rl-icon" style={{ ['--ic' as string]: iconTone(icon) }} aria-hidden="true">
        <Icon name={icon} />
        {!placeholderOf(p.photo) && <span className="rl-photo" {...lazyBg(tilePhoto(p.photo))} />}
      </span>
      <Link className="rl-main" href={`/adresses/${p.slug}`}>
        <h3>
          <bdi>{title}</bdi>
        </h3>
        <p className="rl-type">
          <MetierName metier={metier} category={p.category} /> · <bdi>{p.city}</bdi>
          {/* Statut public : seulement une vérification acquise. « À vérifier » reste interne (/admin). */}
          {(p.status === 'verified' || p.status === 'labelled') && (
            <>
              {' · '}
              <b><Tx>{PLACE_STATUS[p.status]}</Tx></b>
            </>
          )}
        </p>
        {detail && (
          <p>
            <bdi>{detail}</bdi>
          </p>
        )}
      </Link>
      <span className="rl-actions">
        {(p.tel || p.appel) && (
          <CallButton slug={p.slug} name={title} tel={p.tel} className="is-primary">
            <Tx>Appeler</Tx>
          </CallButton>
        )}
        {route && (
          <a href={route} target="_blank" rel="noreferrer">
            <Tx>Itinéraire</Tx>
          </a>
        )}
        <SaveButton itemType="listing" itemKey={p.slug} label={p.name} />
      </span>
    </article>
  )
}

/** Liste de cartes hors annuaire (villes, accueil…) : même carte, en panneau ; deux colonnes sur ordinateur. */
export function PlacePanel({ places, more }: { places: PlaceRowData[]; more?: { href: string; label: string } }) {
  return (
    <div className="place-panel" data-reveal>
      <div className="place-panel-list">
        {places.map((p) => (
          <PlaceRow key={p.slug} p={p} />
        ))}
      </div>
      {more && (
        <Link className="place-panel-more" href={more.href}>
          {more.label} ›
        </Link>
      )}
    </div>
  )
}

/**
 * Adresses en cartes photo (guides, rubriques) : même carte que les guides voisins ; carrousel sur mobile.
 * Sans photo du lieu, la photo de sa catégorie ; à défaut, le pictogramme de la rubrique. Jamais de case vide.
 */
export function PlaceCards({ places }: { places: PlaceRowData[] }) {
  return (
    <ul className="dm-cards place-cards swipe">
      {places.map((p) => {
        const src = placeholderOf(p.photo) ? categoryPhoto(p.category, p.name)?.src : p.photo
        const [icon] = SECTOR_VISUAL[p.sector ?? ''] ?? ['pin']
        return (
          <li key={p.slug} className="dm-card">
            <Link href={`/adresses/${p.slug}`} className="dm-card-main">
              <span className="dm-card-media">
                <Visual src={src ?? undefined} icon={icon} tone="vert" />
                <span className="place-badge" aria-hidden="true">
                  <Icon name={icon} />
                </span>
              </span>
              <span className="dm-card-text">
                <b>{p.titre ?? p.name}</b>
                <small>
                  <CategoryName>{p.category}</CategoryName> · {p.city}
                </small>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
