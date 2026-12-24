import { LOCALE } from '@/platform/shell/dashboard/textCore'
import { pageLang, serverTx } from '@/platform/i18n/site'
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
  weeklyLines,
} from '@/modules/sante'
import { getPlaceCounts, searchPlaces } from '@/modules/annuaire'
import { categoryPath } from '@/platform/referentiel/slug'
import { SlotPicker } from '@/modules/sante/ui'
import { Pic, Tile, TONES, type PicName } from '@/platform/ui/Tile'
import { WILAYAS } from '@/platform/referentiel/catalog'
import { PhotoGallery } from '@/platform/ui/PhotoGallery'
import { ficheGallery } from '@/platform/ui/gallery'
import { SaveButton } from '@/modules/membres/ui'
import { LeadFormSlot } from '@/modules/pros/ui'
import { Icon, iconTone } from '@/platform/ui/Icon'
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

/**
 * Fiche praticien : maquette « Docteur Démo » validée par Rad (10 déc. 2026), à l’identique. Carte en haut, identité posée dessus,
 * rendez-vous en étapes, « En bref », « Infos pratiques », « Autres médecins ». Une donnée absente n’a pas de ligne.
 */
const verifiedOn = (iso: string) =>
  new Intl.DateTimeFormat(LOCALE[pageLang()], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Algiers' }).format(new Date(iso))

async function Practitioner({ params }: Props) {
  const tx = serverTx()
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
      value: (p.specialties ?? []).map((v) => (v === 'medecine-generale' ? tx('Médecine générale') : specialtyLabel(v))).join(', '),
      icon: 'steth',
      tone: '#2f6bff',
    },
    c.modes.length && {
      label: 'Consultation',
      value: c.modes.map((m) => (m === 'visio' ? tx('En visio') : tx('Au cabinet'))).join(' · '),
      icon: 'video',
      tone: '#7c3aed',
    },
    p.payment && !p.demo && { label: 'Paiement', value: p.payment, icon: 'card', tone: '#db2777' },
    p.languages?.length && { label: 'Langues', value: p.languages.map(languageLabel).join(', '), icon: 'lang', tone: '#0891b2' },
  ].filter(Boolean) as { label: string; value: string; icon: PicName; tone: string }[]
  // Confrères : même catégorie de l’annuaire, même ville ; le lien ouvre toute la wilaya.
  const dentaire = (p.specialties ?? []).some((v) => v === 'dentiste' || v === 'orthodontie')
  const category = dentaire ? 'Dentistes' : 'Médecins'
  const [others, counts] = await Promise.all([p.city ? searchPlaces({ category, wilaya: p.wilaya ?? undefined, q: p.city }, 6) : null, getPlaceCounts()])
  const near = (others?.places ?? []).filter((o) => o.name !== p.name).slice(0, 5)
  const inWilaya = wilaya ? (counts.wilayaCategory[wilaya]?.[category] ?? 0) : 0
  const address = [...new Set([p.address, p.city].filter(Boolean))].join(', ')
  const hours = weeklyLines(p.weekly, LOCALE[pageLang()])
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
      description: p.demo ? null : p.bio,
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
    <div className={`pl dd${pos ? ' has-map' : ''}`}>
      <JsonLd data={jsonLd} />
      <HistoryBeacon k="view" text={p.name} />
      <nav className="pl-crumbs" aria-label={tx('Fil d’Ariane')}>
        <Link href="/praticiens">{tx('Praticiens')}</Link>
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

      {pos && (
        <div className="dd-map">
          <PlaceMap places={[{ slug: p.slug ?? '', name: p.name, category: specialties[0] ?? 'Praticien', city: p.city, pos, exact: true }]} itineraire={directions} />
        </div>
      )}

      <div className="dd-grid">
        <section className="dd-card dd-id">
          <div className="dd-who">
            {c.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="dd-photo" src={c.photo} alt="" width={56} height={56} />
            ) : (
              <span className="dd-photo is-metier" style={{ ['--ic' as string]: iconTone(dentaire ? 'tooth' : 'stethoscope') }} aria-hidden="true">
                <Icon name={dentaire ? 'tooth' : 'stethoscope'} />
              </span>
            )}
            <div>
              <span className="dd-tag">
                {tx(category)} · {p.city}
              </span>
              <h1>
                {p.name}
                {p.demo && <span className="dd-demo">{tx('Démo')}</span>}
              </h1>
            </div>
          </div>
          <p className={`dd-status${c.verified ? ' is-verified' : ''}`}>
            <Tile small icon={c.verified ? 'check' : 'shield'} tone={c.verified ? '#16a34a' : '#ca8a04'} />
            {c.verified
              ? p.verifiedAt ? tx('Identité et diplôme vérifiés par DALIL le {date}', { date: verifiedOn(p.verifiedAt) }) : tx('Identité et diplôme vérifiés par DALIL')
              : tx('Vérification DALIL en cours')}
          </p>
          <div className="pl-actions dd-acts">
            {directions && (
              <a className="button primary is-route" href={directions} target="_blank" rel="noreferrer">
                <Pic name="route" />
                {ACTION_LABELS.directions[L]}
              </a>
            )}
            <SaveButton itemType="practitioner" itemKey={p.slug ?? ''} label={p.name} variant="button" />
            <PlaceActions
              name={p.name}
              phone={p.demo || p.owner ? null : p.phone}
              target={p.demo ? null : { collection: 'practitioners', id: p.id }}
              shareIcon={<Pic name="share" color="#7c3aed" />}
            />
            {!p.demo && <LeadFormSlot collection="practitioners" id={p.id} />}
          </div>
          {(claimable || p.demo) && <ClaimLink label={tx('Vous êtes ce praticien ? Activez la prise de rendez-vous')} />}
          {complementary && (
            <p className="booking-note">
              {tx('Pratique complémentaire : elle ne remplace pas un avis médical. DALIL vérifie l’identité et les diplômes déclarés, pas l’efficacité d’une méthode.')}
            </p>
          )}
        </section>

        <div className="dd-rdv">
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
            <div className="dd-card">
              <h2>{tx('Réservation en ligne bientôt disponible')}</h2>
              <p className="booking-note">
                {p.phone && !p.owner ? tx('En attendant, appelez le cabinet : {phone}', { phone: p.phone }) : tx('Revenez bientôt.')}
              </p>
            </div>
          )}
        </div>

        <div className="dd-rest">
          {!!p.photos?.length && (
            <section className="dd-card dd-photos">
              <h2>{tx('Photos')}</h2>
              <PhotoGallery photos={ficheGallery(p.photos, null, p.name)} title={p.name} />
            </section>
          )}
          {!!facts.length && (
            <section className="dd-card">
              <h2>{tx('En bref')}</h2>
              <ul className="dd-facts">
                {facts.map((f) => (
                  <li key={f.label}>
                    <Tile icon={f.icon} tone={f.tone} />
                    <span>{tx(f.label)}</span>
                    <b>{f.value}</b>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="dd-card">
            <h2>{tx('Infos pratiques')}</h2>
            <dl className="dd-info">
              {address && (
                <div>
                  <dt>
                    <Tile small icon="pin" tone="#2563eb" />
                    {tx('Adresse')}
                  </dt>
                  <dd>
                    {p.cabinetName && <span>{p.cabinetName}</span>}
                    <span>{address}</span>
                    {wilaya && <small>{tx('Wilaya de')}{' '}{wilaya}</small>}
                  </dd>
                </div>
              )}
              {hours.length > 0 && (
                <div>
                  <dt>
                    <Tile small icon="clock" tone="#ea580c" />
                    {tx('Horaires')}
                  </dt>
                  <dd>
                    {hours.map((h) => (
                      <span key={h}>{h}</span>
                    ))}
                    {specialHoursLines(p.specialHours).map((h) => (
                      <small key={h.label + h.dates}>
                        {SPECIAL_HOURS_LABEL} : {tx(h.label)}, {h.dates} · {h.time}
                      </small>
                    ))}
                  </dd>
                </div>
              )}
              <div>
                <dt>
                  <Tile small icon="access" tone="#7c3aed" />
                  {tx('Accès au cabinet')}
                </dt>
                <dd>
                  <span>{tx('À vérifier')}</span>
                </dd>
              </div>
            </dl>
          </section>

          {near.length > 0 && (
            <section className="dd-card">
              <h2>{dentaire ? tx('Autres dentistes à {ville}', { ville: p.city }) : tx('Autres médecins à {ville}', { ville: p.city })}</h2>
              <ul className="dd-near">
                {near.map((o, i) => (
                  <li key={o.slug}>
                    <Link href={`/adresses/${o.slug}`} prefetch={false}>
                      <Tile icon="steth" tone={TONES[i % TONES.length]} />
                      <span>
                        <b>{o.titre ?? o.name}</b>
                        <small>
                          {tx(category)} · {o.city}
                        </small>
                      </span>
                      <i aria-hidden="true">›</i>
                    </Link>
                  </li>
                ))}
              </ul>
              {inWilaya > near.length && (
                <Link className="dd-all" href={categoryPath('sante-soins', category, p.wilaya)} prefetch={false}>
                  {dentaire ? tx('Voir les {n} dentistes de la wilaya', { n: inWilaya }) : tx('Voir les {n} médecins de la wilaya', { n: inWilaya })} <span aria-hidden="true">›</span>
                </Link>
              )}
            </section>
          )}

          {(p.bio || p.demo) && (
            <section className="dd-card">
              <h2>{tx('Présentation')}</h2>
              {p.bio && !p.demo && <p className="pl-text">{p.bio}</p>}
              {p.demo && (
                <p className="booking-note">
                  {tx('Exemple : ce praticien n’existe pas. Essayez tout le parcours — réservation, email de confirmation, ajout à votre agenda — sans engagement. Aucune consultation n’aura lieu ; le rendez-vous est effacé après l’heure prévue.')}
                </p>
              )}
            </section>
          )}

          {!!p.diplomas?.length && (
            <section className="dd-card">
              <h2>{tx('Diplômes')}</h2>
              <dl className="dd-info">
                {p.diplomas.map((d, i) => (
                  <div key={i}>
                    <dt>{d.verified ? tx('Vérifié par DALIL') : tx('Déclaré')}</dt>
                    <dd>
                      <span>
                        {tx(d.title)}
                        {d.institution ? ` — ${d.institution}` : ''}
                        {d.year ? ` (${d.year})` : ''}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <footer className="pl-sources">
            <span>
              {tx('Informations déclarées par le praticien')}
              {c.verified ? tx(', identité et diplôme vérifiés par DALIL') : ''}.
            </span>
            <Link href="/feedback">{tx('Signaler une erreur')}</Link>
          </footer>
        </div>
      </div>
    </div>
  )
}

export default withSectionGate(Practitioner, (p) => `/praticiens/${p.slug}`)
