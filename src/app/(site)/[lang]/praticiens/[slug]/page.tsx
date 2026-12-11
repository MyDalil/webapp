import { HistoryBeacon } from '@/modules/membres/ui'
import { SPECIAL_HOURS_LABEL, specialHoursLines } from '@/platform/referentiel/horaires'
import { isLang } from '@/platform/i18n'
import { ACTION_LABELS } from '@/platform/seo/share'
import type { Metadata } from 'next'
import Link from '@/platform/ui/Link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import {
  bookableModes,
  languageLabel,
  getPractitioner,
  isComplementary,
  specialtyLabel,
  toCard,
} from '@/modules/sante'
import { SlotPicker } from '@/modules/sante/ui'
import { WILAYAS } from '@/platform/referentiel/catalog'
import { PhotoGallery } from '@/platform/ui/PhotoGallery'
import { ficheGallery } from '@/platform/ui/gallery'
import { SaveButton } from '@/modules/membres/ui'
import { LeadFormSlot } from '@/modules/pros/ui'
import { ClaimLink, PlaceActions, PlaceMap } from '@/modules/annuaire/ui'
import { JsonLd } from '@/platform/seo/StructuredData'
import { breadcrumbJsonLd, practitionerJsonLd } from '@/platform/seo/jsonLd'
import { absoluteAsset, absoluteUrl, asLang, factualDescription, ficheMetadata } from '@/platform/seo/metadata'
import { videoEnabled } from '@/platform/video'
import { withSectionGate } from '@/platform/ui/SectionGate'

export const revalidate = 604800 // 7 jours : la publication rafraîchit déjà la page à la demande (offre gratuite Vercel)
// Sans generateStaticParams, Next 16 recalcule la page à chaque visite malgré `revalidate`.
// Liste vide : aucune page au build, chacune mise en cache (ISR) à sa première visite.
export const generateStaticParams = async () => []
type Props = { params: Promise<{ slug: string; lang: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, lang } = await params
  const p = await getPractitioner(slug, isLang(lang) ? lang : undefined)
  return p
    ? {
        ...ficheMetadata({
          lang: asLang(lang),
          path: `/praticiens/${p.slug ?? slug}`,
          title: `${p.name} — prendre rendez-vous`,
          description: factualDescription([`${(p.specialties ?? []).map(specialtyLabel).join(', ')} à ${p.city}.`, (p.modes ?? []).length ? 'Réservation en ligne.' : null, p.bio]),
          // Aperçu de lien : photo hébergée, jamais une image calculée par fiche (coût Vercel, 5 déc. 2026).
          image: absoluteAsset(toCard(p).photo) ?? absoluteAsset('/og.png'),
        }),
        // Praticien d’exemple : visible sur DALIL, jamais proposé à Google.
        ...(p.demo ? { robots: { index: false, follow: true } } : {}),
      }
    : {}
}

/** Fiche praticien : modèle unique des fiches DALIL (galerie, colonne d’identité à droite), avec la prise de rendez-vous en plus. */
const verifiedOn = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Algiers' }).format(new Date(iso))

async function Practitioner({ params }: Props) {
  const { slug, lang } = await params
  const p = await getPractitioner(slug, isLang(lang) ? lang : undefined)
  if (!p) notFound()
  const c = toCard(p)
  const wilaya = p.wilaya ? WILAYAS.find((w) => String(w.code) === p.wilaya)?.name : null
  const complementary = (p.specialties ?? []).some(isComplementary)
  const specialties = (p.specialties ?? []).map(specialtyLabel)
  const first = p.specialties?.[0]
  const pos: [number, number] | null =
    typeof p.lat === 'number' && typeof p.lng === 'number' ? [p.lat, p.lng] : null
  const directions = pos
    ? `https://www.google.com/maps/dir/?api=1&destination=${pos[0]},${pos[1]}`
    : null
  const facts = [
    specialties.length && {
      label: specialties.length > 1 ? 'Spécialités' : 'Spécialité',
      value: specialties.join(', '),
    },
    c.modes.length && {
      label: 'Consultation',
      value: c.modes.map((m) => (m === 'visio' ? 'En visio' : 'Au cabinet')).join(' · '),
    },
    p.fee && { label: 'Tarif', value: p.fee },
    p.payment && { label: 'Paiement', value: p.payment },
    p.languages?.length && { label: 'Langues', value: p.languages.map(languageLabel).join(', ') },
  ].filter(Boolean) as { label: string; value: string }[]
  const L = asLang(lang)
  const url = absoluteUrl(L, `/praticiens/${p.slug ?? slug}`)
  // Fiche sans compte professionnel rattaché (importée) : le praticien peut la revendiquer gratuitement.
  const claimable = !p.demo && !p.owner
  const jsonLd = [
    practitionerJsonLd({
      name: p.name,
      url,
      lang: L,
      specialties: p.specialties,
      description: p.bio,
      address: { street: [p.cabinetName, p.address].filter(Boolean).join(', '), locality: p.city, region: wilaya },
      pos,
      phone: p.demo || p.owner ? null : p.phone,
      image: absoluteAsset(c.photo),
      languages: (p.languages ?? []).map(languageLabel),
    }),
    breadcrumbJsonLd([
      { name: 'Praticiens', url: absoluteUrl(L, '/praticiens') },
      ...(first ? [{ name: specialtyLabel(first), url: absoluteUrl(L, `/praticiens?specialite=${first}`) }] : []),
      { name: p.name, url },
    ]),
  ]
  return (
    <div className="pl">
      <JsonLd data={jsonLd} />
      <HistoryBeacon k="view" text={p.name} />
      <nav className="pl-crumbs" aria-label="Fil d’Ariane">
        <Link href="/praticiens">Praticiens</Link>
        {first && (
          <>
            {' '}
            › <Link href={`/praticiens?specialite=${first}`}>{specialtyLabel(first)}</Link>
          </>
        )}
        {first && p.wilaya && (
          <>
            {' '}
            › <Link href={`/praticiens?specialite=${first}&wilaya=${p.wilaya}`}>{wilaya}</Link>
          </>
        )}
      </nav>

      <div className="pl-grid">
        <div className="pl-main">
          <PhotoGallery
            photos={ficheGallery(p.photos, c.photo, p.name)}
            title={p.name}
          />
          {p.demo && (
            <p className="praticien-notice">
              Exemple : ce praticien n’existe pas. Essayez tout le parcours — réservation, email de
              confirmation, ajout à votre agenda, visio — sans engagement. Aucune consultation n’aura lieu ; le
              rendez-vous est effacé après l’heure prévue.
            </p>
          )}
          {complementary && (
            <p className="praticien-notice">
              Pratique complémentaire : elle ne remplace pas un avis médical. DALIL vérifie
              l’identité et les diplômes déclarés, pas l’efficacité d’une méthode.
            </p>
          )}

          {p.bio && (
            <section className="pl-section">
              <h2>Présentation</h2>
              <p className="pl-text">{p.bio}</p>
            </section>
          )}

          {!!facts.length && (
            <section className="pl-section">
              <h2>En bref</h2>
              <ul className="pl-facts">
                {facts.map((f) => (
                  <li key={f.label}>
                    <span>{f.label}</span>
                    <b>{f.value}</b>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!!p.diplomas?.length && (
            <section className="pl-section">
              <h2>Diplômes</h2>
              <ul className="pl-facts">
                {p.diplomas.map((d, i) => (
                  <li key={i}>
                    <span>{d.verified ? 'Vérifié par DALIL' : 'Déclaré'}</span>
                    <b>
                      {d.title}
                      {d.institution ? ` — ${d.institution}` : ''}
                      {d.year ? ` (${d.year})` : ''}
                    </b>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <footer className="pl-sources">
            <span>
              Informations déclarées par le praticien
              {c.verified ? ', identité et diplôme vérifiés par DALIL' : ''}.
            </span>
            <span>Tarif à régler directement au praticien : DALIL n’encaisse rien.</span>
            <Link href="/feedback">Signaler une erreur</Link>
          </footer>
        </div>

        <aside className="pl-side">
          <div className="pl-card pl-id">
            <span className="pl-tag">
              {specialties[0] ?? 'Praticien'} · {p.city}
            </span>
            <h1>{p.name}</h1>
            {p.title && <p className="pl-alt">{p.title}</p>}
            <p className={`pl-status is-${c.verified ? 'verified' : 'checking'}`}>
              {c.verified
                ? `Identité et diplôme vérifiés par DALIL${p.verifiedAt ? ` le ${verifiedOn(p.verifiedAt)}` : ''}`
                : 'Vérification DALIL en cours'}
            </p>
            <div className="pl-actions">
              {directions ? (
                <a className="button primary" href={directions} target="_blank" rel="noreferrer">
                  {ACTION_LABELS.directions[L]}
                </a>
              ) : (
                <span />
              )}
              <SaveButton
                itemType="practitioner"
                itemKey={p.slug ?? ''}
                label={p.name}
                variant="button"
              />
              <PlaceActions name={p.name} phone={p.demo || p.owner ? null : p.phone} target={p.demo ? null : { collection: 'practitioners', id: p.id }} />
              {!p.demo && <LeadFormSlot collection="practitioners" id={p.id} />}
            </div>
            {claimable && <ClaimLink label="Vous êtes ce praticien ? Gérez cette fiche gratuitement" />}
          </div>

          <div className="pl-book">
            {c.modes.length ? (
              <Suspense>
                <SlotPicker
                  slug={p.slug ?? ''}
                  name={p.name}
                  modes={bookableModes(p)}
                  visioSoon={(p.modes ?? []).includes('visio') && !videoEnabled()}
                  cancelNoticeHours={p.cancelNoticeHours ?? 24}
                  motifs={(p.motifs ?? []).map((m) => ({ name: m.name, minutes: m.minutes }))}
                />
              </Suspense>
            ) : (
              <div className="pl-card">
                <h2>Réservation en ligne bientôt disponible</h2>
                <p className="booking-note">
                  {p.phone && !p.owner ? `En attendant, appelez le cabinet : ${p.phone}` : 'Revenez bientôt.'}
                </p>
              </div>
            )}
          </div>

          <div className="pl-card">
            <h2>Infos pratiques</h2>
            <dl className="pl-info">
              <div>
                <dt>Cabinet</dt>
                <dd>
                  {p.cabinetName && <b>{p.cabinetName}</b>}
                  <span>{[...new Set([p.address, p.city].filter(Boolean))].join(', ')}</span>
                  {wilaya && <small>Wilaya de {wilaya}</small>}
                </dd>
              </div>
              {specialHoursLines(p.specialHours).length > 0 && (
                <div>
                  <dt>{SPECIAL_HOURS_LABEL}</dt>
                  <dd>
                    {specialHoursLines(p.specialHours).map((h) => (
                      <span key={h.label + h.dates}>
                        {h.label}, {h.dates} · {h.time}
                      </span>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
            {pos && (
              <div className="pl-map">
                <PlaceMap
                  places={[
                    {
                      slug: p.slug ?? '',
                      name: p.name,
                      category: specialties[0] ?? 'Praticien',
                      city: p.city,
                      pos,
                      exact: true,
                    },
                  ]}
                />
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}

export default withSectionGate(Practitioner, (p) => `/praticiens/${p.slug}`)
