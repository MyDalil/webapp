import type { GalleryPhoto } from './PhotoGallery'

type MediaLike = { id?: number; url?: string | null; alt?: string | null; sizes?: { cover?: { url?: string | null } | null } | null } | number | null | undefined
/** Photos d’une fiche (praticien, prestataire) : la première est la couverture ; sinon la photo de profil seule. */
export function ficheGallery(photos: MediaLike[] | null | undefined, fallback: string | null | undefined, title: string): GalleryPhoto[] {
  const list = (photos ?? []).flatMap((m) => (m && typeof m === 'object' && m.url ? [{ url: m.sizes?.cover?.url ?? m.url, alt: m.alt || title, credit: null, href: null, mediaId: m.id ?? null }] : []))
  return list.length ? list : fallback ? [{ url: fallback, alt: title, credit: null, href: null }] : []
}
