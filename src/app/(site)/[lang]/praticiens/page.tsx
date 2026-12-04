import { isLang } from '@/platform/i18n'
import type { Metadata } from 'next'
import Link from '@/platform/ui/Link'
import { FaqBlock } from '@/modules/contenus/ui'
import { SponsoredList } from '@/modules/pros/ui'
import { LANGUAGES, SPECIALTIES, isComplementary, languageLabel, searchPractitioners, specialtyLabel } from '@/modules/sante'
import { searchPlaces, type PlaceCard } from '@/modules/annuaire'
import { WILAYAS } from '@/platform/referentiel/catalog'
import { withSectionGate } from '@/platform/ui/SectionGate'
import { lazyBg } from '@/platform/ui/lazyBg'
import { tilePhoto } from '@/platform/referentiel/photos'
import { Icon, iconFor, iconTone } from '@/platform/ui/Icon'
import { unstable_cache } from 'next/cache'

export const metadata: Metadata = { title: 'Trouver un praticien', description: 'Trouvez un professionnel de santé près de vous : coordonnées, et rendez-vous en ligne chez les praticiens qui le proposent.' }
export const dynamic = 'force-dynamic'

type Q = { specialite?: string; wilaya?: string; mode?: string; langue?: string; q?: string }
const TZ = 'Africa/Algiers'
const nextLabel = (iso: string) => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(new Date(iso))
const groups = [...new Set(SPECIALTIES.map((s) => s.group))]
const shortNext = (iso: string) => new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(new Date(iso))
/** Ville affichée proprement (« oran » → « Oran », « ain oussara » → « Ain Oussara ») ; la base n’est pas modifiée. */
const cityLabel = (c?: string | null) => (c ?? '').trim().replace(/(^|[\s'’-])(\p{Ll})/gu, (_m, a: string, b: string) => a + b.toUpperCase())
const meta = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ')
/**
 * Aucun praticien réservable : jamais une page vide (décision de Rad, 2026-10-26).
 * On montre de vrais établissements de santé de l’annuaire (sources ouvertes, statut affiché) : la wilaya choisie d’abord.
 */
async function healthPlaces(wilaya?: string, specialty?: string): Promise<PlaceCard[]> {
  const category = specialty === 'hijama' ? 'Hijama' : undefined
  // Les médecins d’abord, puis cliniques et hôpitaux ; pharmacies et laboratoires ne sont pas des praticiens.
  const pick = (list: PlaceCard[]) => {
    const kept = list.filter((p) => category || !['Pharmacies', 'Laboratoires'].includes(p.category))
    const doctor = (p: PlaceCard) => ['Médecins', 'Dentistes'].includes(p.category)
    return [...kept.filter(doctor), ...kept.filter((p) => !doctor(p))].slice(0, 12)
  }
  const local = wilaya ? pick((await searchPlaces({ sector: 'sante-soins', category, wilaya }, 60)).places) : []
  if (local.length) return local
  return pick((await searchPlaces({ sector: 'sante-soins', category }, 60)).places)
}
// Listes mises en cache : la base n’est lue qu’une fois par heure (lieux) ou toutes les 5 min (créneaux), pas à chaque visite.
const cachedHealthPlaces = unstable_cache(healthPlaces, ['sante-lieux-v2'], { revalidate: 3600, tags: ['places'] })
const cachedPractitioners = unstable_cache((q: Parameters<typeof searchPractitioners>[0]) => searchPractitioners(q), ['sante-praticiens-v2'], { revalidate: 300, tags: ['practitioners'] })

async function Practitioners({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<Q> }) {
  const q = await searchParams
  const { lang: raw } = await params
  const lang = isLang(raw) ? raw : 'fr'
  const results = await cachedPractitioners({ specialty: q.specialite, wilaya: q.wilaya, mode: q.mode, language: q.langue, text: q.q?.slice(0, 80) })
  const wilaya = q.wilaya ? WILAYAS.find((w) => String(w.code) === q.wilaya)?.name : null
  // Une seule liste (Rad, 2026-11-15) : les praticiens réservables en ligne, puis les médecins de l’annuaire. Jamais de page vide.
  const nearby = await cachedHealthPlaces(q.wilaya, q.specialite)
  return (
    <div className="praticiens">
      <section className="praticiens-hero">
        <div className="container">
          <p className="eyebrow">Santé</p>
          <h1>Trouver un praticien.</h1>
          <p className="auth-lead">Trouvez un professionnel de santé près de vous. Prenez rendez-vous en ligne quand le praticien le propose, sinon appelez-le.</p>
          <form className="praticiens-search" action="/praticiens">
            <label>
              <span>Spécialité</span>
              <select name="specialite" defaultValue={q.specialite ?? ''}>
                <option value="">Toutes</option>
                {groups.map((g) => (
                  <optgroup key={g} label={g}>
                    {SPECIALTIES.filter((s) => s.group === g).map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <label>
              <span>Où</span>
              <select name="wilaya" defaultValue={q.wilaya ?? ''}>
                <option value="">Toute l’Algérie</option>
                {[...WILAYAS].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map((w) => (
                  <option key={w.code} value={String(w.code)}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Consultation</span>
              <select name="mode" defaultValue={q.mode ?? ''}>
                <option value="">Cabinet ou visio</option>
                <option value="cabinet">Au cabinet</option>
                <option value="visio">En visio</option>
              </select>
            </label>
            <label>
              <span>Langue</span>
              <select name="langue" defaultValue={q.langue ?? ''}>
                <option value="">Toutes</option>
                {LANGUAGES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            <button className="button primary">Rechercher</button>
          </form>
        </div>
      </section>

      <section className="section container">
        <SponsoredList lang={lang} collection="practitioners" wilaya={q.wilaya} where={q.specialite ? { specialties: { in: [q.specialite] } } : undefined} />
        {results.length > 0 && (
          <p className="praticiens-count">
            {results.length} praticien{results.length > 1 ? 's' : ''} avec rendez-vous en ligne
            {q.specialite ? ` · ${specialtyLabel(q.specialite)}` : ''}
            {wilaya ? ` · ${wilaya}` : ''}
          </p>
        )}
        {results.length > 0 && (
          <ul className="pc-list">
            {results.map((p) => (
              <li key={p.slug} className="pc pc-bookable">
                {p.photo ? (
                  <span className="pc-ico pc-photo" {...lazyBg(tilePhoto(p.photo))} aria-hidden="true" />
                ) : (
                  <span className="pc-ico ico-dot" style={{ ['--ic' as string]: iconTone('stethoscope') }} aria-hidden="true">
                    <Icon name="stethoscope" />
                  </span>
                )}
                <div className="pc-body">
                  <Link className="pc-link" href={`/praticiens/${p.slug}`}>
                    <h3 className="pc-name">{p.name}</h3>
                  </Link>
                  <p className="pc-meta">{meta(p.specialties.map(specialtyLabel).join(', ') + (p.specialties.some(isComplementary) ? ' (complémentaire)' : ''), cityLabel(p.city))}</p>
                  <p className="pc-tags">
                    {p.demo && <span className="pc-tag">Exemple</span>}
                    {p.verified && <span className="pc-tag pc-tag-ok">Vérifié</span>}
                    {p.modes.includes('visio') && <span className="pc-tag">Visio</span>}
                    {p.fee && <span className="pc-tag">{p.fee}</span>}
                    {!!p.languages.length && <span className="pc-tag">{p.languages.map(languageLabel).join(' · ')}</span>}
                  </p>
                </div>
                <div className="pc-side">
                  {p.next ? <small className="pc-next" title={nextLabel(p.next)}>{shortNext(p.next)}</small> : <small className="pc-next pc-next-none">Complet 30 j</small>}
                  <span className="pc-cta"><span className="pc-cta-t">Rendez-vous</span></span>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="praticiens-empty">
          <h2>{wilaya ? `Médecins et établissements à ${wilaya}` : 'Médecins et établissements de santé'}</h2>
          <p>Appelez directement ou préparez votre visite. Le rendez-vous en ligne s’ajoute dès qu’un praticien rejoint DALIL.</p>
          {!!nearby.length && (
            <ul className="pc-list">
              {nearby.map((p) => {
                const photo = p.photo && !p.photo.includes('/images/lieu') ? tilePhoto(p.photo) : null
                const icon = iconFor(p.category, 'stethoscope')
                return (
                  <li key={p.slug} className="pc praticien-card">
                    {photo ? (
                      <span className="pc-ico pc-photo" {...lazyBg(photo)} aria-hidden="true" />
                    ) : (
                      <span className="pc-ico ico-dot" style={{ ['--ic' as string]: iconTone(icon) }} aria-hidden="true">
                        <Icon name={icon} />
                      </span>
                    )}
                    <div className="pc-body">
                      <Link className="pc-link" href={`/adresses/${p.slug}`}>
                        <h3 className="pc-name">{p.name}</h3>
                      </Link>
                      <p className="pc-meta">{meta(p.category === 'Médecins' ? null : p.category, cityLabel(p.city))}</p>
                    </div>
                    <div className="pc-side">
                      <span className="pc-cta"><span className="pc-cta-t">Voir</span></span>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          <p>
            <Link href={`/annuaire/sante-soins${q.wilaya ? `?wilaya=${q.wilaya}` : ''}`}>Tous les établissements de santé ›</Link>
          </p>
          <Link className="button outline" href="/connexion/professionnel">
            Vous êtes praticien ? Activez la prise de rendez-vous
          </Link>
        </div>
      </section>
      <FaqBlock lang={lang} path="/praticiens" />
    </div>
  )
}

export default withSectionGate(Practitioners, () => '/praticiens')
