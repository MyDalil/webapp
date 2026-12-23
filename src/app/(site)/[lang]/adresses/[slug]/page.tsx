import { serverTx, withLang } from '@/platform/i18n/site'
import { FicheChat, HistoryBeacon } from '@/modules/membres/ui'
import { SPECIAL_HOURS_LABEL, specialHoursLines } from '@/platform/referentiel/horaires'
import { isLang, langPath } from '@/platform/i18n'
import { ACTION_LABELS } from '@/platform/seo/share'
import type { Metadata } from 'next'
import Link from '@/platform/ui/Link'
import { notFound, permanentRedirect } from 'next/navigation'
import { placeGate } from '@/platform/ui/SectionGate'
import { attendHoraires, categoryPhoto, contactTitre, factsOf, ficheContact, formatDate, getPlaceCounts, metierDe, nearbyCards, presentIntro, surRendezVous } from '@/modules/annuaire'
import { directionsUrl } from '@/platform/maps'
import { categoryLabel } from '@/platform/i18n'
import { Icon, iconMetier, iconTone } from '@/platform/ui/Icon'
import { Pic, Tile, TONES } from '@/platform/ui/Tile'
import { FicheFacts, FicheInfo, FicheNear } from '@/platform/ui/Fiche'
import { languageLabel } from '@/platform/referentiel/languages'
import { SECTORS } from '@/platform/referentiel/catalog'
import { categoryPath } from '@/platform/referentiel/slug'
import { latinCity } from '@/platform/referentiel/communes'
import { PhotoGallery } from '@/platform/ui/PhotoGallery'
import { SaveButton } from '@/modules/membres/ui'
import { LeadFormSlot } from '@/modules/pros/ui'
import { ClaimLink, ContactCard, PlaceActions, PlaceMap, type ContactLine } from '@/modules/annuaire/ui'
import { JsonLd } from '@/platform/seo/StructuredData'
import { breadcrumbJsonLd, placeJsonLd } from '@/platform/seo/jsonLd'
import { absoluteAsset, absoluteUrl, asLang, factualDescription, ficheMetadata } from '@/platform/seo/metadata'
import { placeClaimLabel } from '@/platform/seo/claim'
import { thumbHashDataUrl } from '@/platform/storage/thumbhash'
import { galleryOf, getPlace, keptPlaceSlug, position, sectorTitle, wilayaName } from '@/modules/annuaire'

type Props = { params: Promise<{ slug: string; lang: string }> }

/**
 * Aucune fiche construite au build (décision de Rad, 7 déc. 2026) : chaque fiche est créée à sa première visite,
 * puis gardée en cache 30 jours et rafraîchie à chaque enregistrement dans /admin. Build plus court, aucune écriture inutile.
 * Sans generateStaticParams, Next 16 recalculerait la page à chaque visite malgré `revalidate` : liste vide.
 */
export const revalidate = 2592000 // 30 jours
export const dynamicParams = true
export const generateStaticParams = async () => []

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang } = await params
  const p = await getPlace(slug, isLang(lang) ? lang : undefined)
  // Fiche sans nom connu (« Mosquée · nom à compléter ») : utile sur place, pas dans les moteurs de recherche.
  const unnamed = p ? /nom à compléter/.test(p.name) : false
  if (!p) return {}
  const where = [latinCity(p.city), p.wilaya ? `wilaya de ${wilayaName(p.wilaya)}` : null].filter(Boolean).join(', ')
  return {
    ...ficheMetadata({
      lang: asLang(lang),
      path: `/adresses/${p.slug ?? slug}`,
      title: `${p.name} — ${p.category}, ${p.city}`,
      description: factualDescription([`${p.category} à ${where}.`, presentIntro(p.intro)]),
      // Aperçu de lien : la photo du lieu, sinon l’image DALIL (plus d’image calculée par fiche : 100 000 calculs en 10 jours, surtout par des robots).
      image: absoluteAsset(galleryOf(p)[0]?.url) ?? absoluteAsset('/og.png'),
    }),
    ...(unnamed ? { robots: { index: false } } : {}),
  }
}

const link = (url: string) => (/^https?:\/\//.test(url) ? url : `https://${url}`)
const social = (v: string, base: string) => (/^https?:\/\//.test(v) ? v : `${base}${v.replace(/^@/, '')}`)
const meters = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`)

/**
 * Fiche lieu — modèle unique du 10 déc. 2026, étendu à toutes les catégories (Rad, 23 déc.) : carte ou vraie photo en haut,
 * identité posée dessus, action propre à la catégorie (`contact.ts`), « En bref », « Infos pratiques », même métier à proximité,
 * provenance discrète en bas. Une photo d’illustration ne passe plus pour une photo du lieu : la carte prend sa place.
 */
async function PlacePage({ params }: Props) {
  const tx = serverTx()
  const { slug, lang } = await params
  const p = await getPlace(slug, isLang(lang) ? lang : undefined)
  if (!p) {
    // Doublon mis de côté : l’ancienne adresse mène à la fiche gardée.
    const kept = await keptPlaceSlug(slug)
    if (kept) permanentRedirect(langPath(asLang(lang), `/adresses/${kept}`))
    notFound()
  }
  const off = await placeGate(`/adresses/${slug}`, lang, { sector: p.sector, category: p.category })
  if (off) return off
  const status = p.verification ?? 'spotted'
  const updated = formatDate(p.verifiedAt ?? null)
  const { pos, exact } = position(p)
  const wilaya = wilayaName(p.wilaya)
  const sector = SECTORS.find((s) => s.slug === p.sector)
  const intro = presentIntro(p.intro)
  const facts = factsOf(p as never).filter((f) => f.label !== 'Catégorie')
  const [nearby, contact, counts] = await Promise.all([nearbyCards(p), ficheContact(p.id), getPlaceCounts()])
  // Fond provisoire de la couverture (aperçu flou ThumbHash) : visible le temps du chargement, recouvert par la photo.
  const photos = galleryOf(p).map((ph, k) => (k === 0 ? { ...ph, placeholder: thumbHashDataUrl(ph.thumbhash) } : ph))
  // Ni photo du lieu ni position : photo d’illustration de la catégorie, créditée comme telle.
  const catPic = categoryPhoto(p.category, p.name)
  const gallery = photos.length ? photos : !pos && catPic ? [{ url: catPic.src, alt: p.category, credit: `Photo d’illustration : ${catPic.credit}`, href: null }] : []
  // Règle Doctolib (11 déc. 2026) : un établissement inscrit sur DALIL n’affiche plus ses numéros ; les échanges restent dans DALIL (numéros gardés en base).
  const joined = contact.inscrit
  const montre = p.showContacts && !joined
  const lines = (p.showContacts ? [
    p.website && { kind: 'web', label: 'Site internet', href: link(p.website), detail: p.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') },
    p.email && { kind: 'mail', label: 'Email', href: `mailto:${p.email}`, detail: p.email },
    p.instagram && { kind: 'social', label: 'Instagram', href: social(p.instagram, 'https://instagram.com/') },
    p.facebook && { kind: 'social', label: 'Facebook', href: social(p.facebook, 'https://facebook.com/') },
  ] : []).filter(Boolean) as ContactLine[]
  const reachable = Boolean((montre && (p.phone || p.whatsapp)) || contact.tel || contact.whatsapp || lines.length)
  const statusLine = status === 'verified' || status === 'labelled' ? `Vérifiée par DALIL${updated ? ` le ${updated}` : ''}` : status === 'checking' ? 'Vérification DALIL en cours' : 'À vérifier · visite DALIL à venir'
  // Logo officiel (entreprises, organismes) : à côté du nom, jamais à la place d’une photo.
  const logo = p.logo && typeof p.logo === 'object' ? p.logo : null
  const logoUrl = logo?.sizes?.logo?.url ?? logo?.url ?? null
  const ville = latinCity(p.city)
  const directions = directionsUrl({ titre: p.name, adresse: p.address, ville, position: exact && pos ? { lat: pos[0], lng: pos[1] } : null })
  const metier = metierDe(p.category, p.name)
  const inWilaya = wilaya ? (counts.wilayaCategory[wilaya]?.[p.category] ?? 0) : 0
  const claim = placeClaimLabel(p.sector, p.category)
  const L = asLang(lang)
  const cat = categoryLabel(p.category, L)
  const url = absoluteUrl(L, `/adresses/${p.slug ?? slug}`)
  const inCategory = sector?.categories.includes(p.category)
  const jsonLd = [
    placeJsonLd({
      name: p.name,
      url,
      lang: L,
      category: p.category,
      description: intro,
      alternateNames: [p.nameEn, p.nameAr],
      address: { street: p.address || p.place, locality: latinCity(p.city), region: wilaya },
      pos: exact ? pos : null,
      phone: p.showContacts && !joined ? p.phone : null,
      website: p.showContacts ? p.website : null,
      images: photos.map((ph) => absoluteAsset(ph.url)),
      hours: (p.hours ?? []).map((h) => `${h.days} ${h.time}`),
    }),
    breadcrumbJsonLd([
      { name: 'Annuaire', url: absoluteUrl(L, '/annuaire') },
      { name: sectorTitle(p.sector), url: absoluteUrl(L, `/annuaire/${p.sector}`) },
      ...(inCategory ? [{ name: p.category, url: absoluteUrl(L, categoryPath(p.sector, p.category)) }] : []),
      ...(inCategory && p.wilaya && wilaya ? [{ name: wilaya, url: absoluteUrl(L, categoryPath(p.sector, p.category, p.wilaya)) }] : []),
      { name: p.name, url },
    ]),
  ]

  return (
    <div className={`pl dd${pos || gallery.length ? ' has-map' : ''}`}>
      <JsonLd data={jsonLd} />
      <HistoryBeacon k="view" text={p.name} />
      <nav className="pl-crumbs" aria-label={tx('Fil d’Ariane')}>
        <Link href="/annuaire">{tx('Annuaire')}</Link> › <Link href={`/annuaire/${p.sector}`}>{sectorTitle(p.sector)}</Link>
        {sector?.categories.includes(p.category) && (
          <>
            {' '}
            › <Link href={categoryPath(p.sector, p.category)}>{p.category}</Link>
          </>
        )}
        {p.wilaya && sector?.categories.includes(p.category) && (
          <>
            {' '}
            › <Link href={categoryPath(p.sector, p.category, p.wilaya)}>{wilaya}</Link>
          </>
        )}
      </nav>

      {gallery.length > 0 ? (
        <div className="dd-hero">
          <PhotoGallery photos={gallery} title={p.name} />
        </div>
      ) : pos ? (
        <div className="dd-map">
          <PlaceMap places={[{ slug: p.slug ?? slug, name: p.name, category: p.category, city: p.city, pos, exact }]} itineraire={directions} />
        </div>
      ) : null}

      <div className="dd-grid">
        <section className="dd-card dd-id">
          <div className="dd-who">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="dd-photo is-logo" src={logoUrl} alt="" width={56} height={56} />
            ) : (
              <span className="dd-photo is-metier" style={{ ['--ic' as string]: iconTone(iconMetier(metier)) }} aria-hidden="true">
                <Icon name={iconMetier(metier)} />
              </span>
            )}
            <div>
              <span className="dd-tag">
                {cat} · <bdi>{ville}</bdi>
              </span>
              <h1>
                <bdi>{p.name}</bdi>
              </h1>
              {(p.nameAr || p.nameEn) && (
                <span className="dd-alt">
                  <bdi>{[p.nameEn, p.nameAr].filter(Boolean).join(' · ')}</bdi>
                </span>
              )}
            </div>
          </div>
          {(status === 'verified' || status === 'labelled') && (
            <p className="dd-status is-verified">
              <Tile small icon="check" tone="#16a34a" />
              {statusLine}
            </p>
          )}
          {status === 'checking' && (
            <p className="dd-status">
              <Tile small icon="shield" tone="#ca8a04" />
              {tx('Vérification DALIL en cours')}
            </p>
          )}
          {/* Niveau de preuve (19 déc. 2026, audit Muse) : une fiche revendiquée le dit, distincte d’une fiche importée. */}
          {joined && status !== 'verified' && status !== 'labelled' && (
            <p className="dd-status is-verified">
              <Tile small icon="check" tone="#16a34a" />
              {tx('Fiche gérée par l’établissement')}
            </p>
          )}
          <div className="pl-actions dd-acts">
            {directions && (
              <a className="button primary is-route" href={directions} target="_blank" rel="noreferrer">
                <Pic name="route" />
                {ACTION_LABELS.directions[L]}
              </a>
            )}
            <SaveButton itemType="listing" itemKey={p.slug ?? slug} label={p.name} variant="button" />
            <PlaceActions name={p.name} target={{ collection: 'places', id: p.id }} shareIcon={<Pic name="share" color="#7c3aed" />} />
          </div>
          {claim && <ClaimLink label={claim} href={`/revendiquer/places/${slug}`} />}
        </section>

        <div className="dd-rdv">
          {reachable && (
            <ContactCard
              slug={p.slug ?? slug}
              name={p.name}
              title={tx(contactTitre(p.sector, p.category))}
              note={surRendezVous(p.category) && !joined ? tx('La réservation en ligne n’est pas encore ouverte ici.') : null}
              phone={montre ? p.phone : null}
              whatsapp={montre ? p.whatsapp : null}
              garde={{ tel: contact.tel, whatsapp: contact.whatsapp }}
              lines={lines}
              target={{ collection: 'places', id: p.id }}
            />
          )}
          <div className="dd-more">
            <LeadFormSlot collection="places" id={p.id} category={p.category} />
            {joined && p.messagingEnabled && <FicheChat id={p.id} name={p.name} />}
          </div>
        </div>

        <div className="dd-rest">
          <FicheFacts
            title={tx('En bref')}
            facts={[...facts, ...(p.languages?.length ? [{ label: 'Langues', value: p.languages.map(languageLabel).join(', ') }] : [])]}
          />

          <section className="dd-card">
            <h2>{tx('Infos pratiques')}</h2>
            <dl className="dd-info">
              <FicheInfo icon="pin" tone="#2563eb" label={tx('Adresse')}>
                <span><bdi>{p.address || p.place || p.city}</bdi></span>
                {wilaya && <small>{tx('Wilaya de')}{' '}{wilaya}</small>}
                {pos && !exact && <small>{tx('Position approximative : centre de')}{' '}{ville}.</small>}
              </FicheInfo>
              {(!!p.hours?.length || specialHoursLines(p.specialHours).length > 0 || attendHoraires(p.category)) && (
                <FicheInfo icon="clock" tone="#ea580c" label={tx('Horaires')}>
                  {p.hours?.length ? (
                    p.hours.map((h) => (
                      <span key={h.id ?? h.days}>
                        {h.days} · {h.time}
                      </span>
                    ))
                  ) : (
                    <span>{tx('À vérifier')}</span>
                  )}
                  {specialHoursLines(p.specialHours).map((h) => (
                    <small key={h.label + h.dates}>
                      {SPECIAL_HOURS_LABEL} : {tx(h.label)}, {h.dates} · {h.time}
                    </small>
                  ))}
                </FicheInfo>
              )}
            </dl>
            {pos && gallery.length > 0 && (
              <div className="dd-minimap">
                <PlaceMap places={[{ slug: p.slug ?? slug, name: p.name, category: p.category, city: p.city, pos, exact }]} itineraire={directions} />
              </div>
            )}
            <Link className="dd-all" href={`/proposer?fiche=${p.slug ?? slug}`} prefetch={false}>
              {tx('Vous connaissez ce lieu ? Complétez la fiche')} <span aria-hidden="true">›</span>
            </Link>
          </section>

          <FicheNear
            title={tx('{categorie} à proximité', { categorie: cat })}
            items={nearby.map((n, i) => ({
              href: `/adresses/${n.slug}`,
              title: n.titre ?? n.name,
              detail: `${latinCity(n.city)} · ${meters(n.distanceM)}`,
              tile: <Tile site={iconMetier(n.metier ?? metier)} tone={TONES[i % TONES.length]} />,
            }))}
            more={inCategory && inWilaya > nearby.length + 1 && wilaya ? { href: categoryPath(p.sector, p.category, p.wilaya), label: tx('Voir les {n} fiches « {categorie} » de la wilaya', { n: inWilaya, categorie: cat }) } : null}
          />

          {/* « Restaurant à Oran, dans la wilaya d’Oran. » répète l’identité : seul un vrai texte s’affiche. */}
          {intro && !/^[^.]{3,60} à [^.]+, dans la wilaya d[^.]+\.$/.test(intro) && (
            <section className="dd-card">
              <h2>{tx('Présentation')}</h2>
              <p className="pl-text">{intro}</p>
            </section>
          )}

          <footer className="pl-sources">
            <span>{updated ? tx('Informations vérifiées le {updated}', { updated }) : tx('Informations issues de sources publiques')}</span>
            {p.source?.provider === 'overture' && (
              <a href="https://overturemaps.org" target="_blank" rel="noreferrer">
                {tx('© Overture Maps Foundation')}
              </a>
            )}
            {p.source?.provider === 'osm' && (
              <a href={p.source.url ?? 'https://www.openstreetmap.org/copyright'} target="_blank" rel="noreferrer">
                {tx('© les contributeurs OpenStreetMap (ODbL)')}
              </a>
            )}
            {!!p.sources?.length && (
              <details>
                <summary>{tx('Sources')}</summary>
                <ul>
                  {p.sources.map((s) => (
                    <li key={s.id ?? s.url}>
                      <a href={link(s.url)} target="_blank" rel="noreferrer">
                        {s.label || s.url.replace(/^https?:\/\//, '')}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <Link href={`/proposer?fiche=${p.slug ?? slug}`}>{tx('Signaler une erreur')}</Link>
            <Link href={`/proposer?type=ferme&fiche=${p.slug ?? slug}`}>{tx('Lieu fermé ?')}</Link>
          </footer>
        </div>
      </div>
    </div>
  )
}

export default withLang(PlacePage)
