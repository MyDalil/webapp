import { PHOTOS, type PhotoKey } from '@/platform/referentiel/photos'

/**
 * Photo d’en-tête : premier enfant d’une section `.praticiens-hero`, `.page-intro`, `.auth-page` ou `.subpage-hero` (styles : proportions.css).
 * Le titre passe en blanc sur un voile sombre ; le formulaire garde son fond, il reste lisible. L’auteur de la photo est cité.
 */
export function HeadPhoto({ photo }: { photo: PhotoKey }) {
  const p = PHOTOS[photo]
  return (
    <>
      <div className="head-photo" aria-hidden="true" style={{ backgroundImage: `url(${p.src})` }} />
      <small className="head-credit">{p.credit}</small>
    </>
  )
}
