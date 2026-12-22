import { LOCALE } from '@/platform/shell/dashboard/textCore'
import { pageLang, serverTx } from '@/platform/i18n/site'
import { pageMetadata } from '@/platform/seo/pages'
import { unstable_cache } from 'next/cache'
import { isLang, langPath } from '@/platform/i18n'
import Link from '@/platform/ui/Link'
import { FaqBlock } from '@/modules/contenus/ui'
import { SponsoredList } from '@/modules/pros/ui'
import { LANGUAGES, SPECIALTIES, directorySpecialty, isComplementary, languageLabel, searchPractitioners, specialtyLabel } from '@/modules/sante'
import { searchPlaces } from '@/modules/annuaire'
import { WILAYAS } from '@/platform/referentiel/catalog'
import { withSectionGate } from '@/platform/ui/SectionGate'
import { lazyBg } from '@/platform/ui/lazyBg'
import { tilePhoto } from '@/platform/referentiel/photos'

export const generateMetadata = pageMetadata('/praticiens')
export const dynamic = 'force-dynamic'

type Q = { specialite?: string; wilaya?: string; mode?: string; langue?: string; q?: string }
const TZ = 'Africa/Algiers'
const nextLabel = (iso: string) => new Intl.DateTimeFormat(LOCALE[pageLang()], { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(new Date(iso))
const groups = [...new Set(SPECIALTIES.map((s) => s.group))]
// Seule une catégorie dédiée ou une mention dans le nom permet de rapprocher une adresse de la spécialité.
async function healthPlaces(wilaya?: string, specialty?: string, language?: string, text?: string) {
  const match = directorySpecialty(specialty)
  const { places } = await searchPlaces({ sector: 'sante-soins', category: match.category, wilaya, q: text || match.term }, 120)
  const eligible = places.filter((p) => ['Médecins', 'Dentistes', 'Cliniques', 'Hôpitaux', 'Hijama'].includes(p.category) && (!language || p.languages.includes(language)))
  const selected = eligible.filter((p) => match.test(p))
  if (selected.length || !specialty || language || text) return { cards: selected.slice(0, 12), alternative: false }
  // Aucun résultat exact : montrer des établissements locaux clairement séparés, sans élargir la wilaya.
  const other = await searchPlaces({ sector: 'sante-soins', wilaya }, 120)
  return { cards: other.places.filter((p) => ['Cliniques', 'Hôpitaux'].includes(p.category)).slice(0, 6), alternative: true }
}

async function Practitioners({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<Q> }) {
  const tx = serverTx()
  const rawQuery = await searchParams
  const q = {
    specialite: SPECIALTIES.find((s) => s.value === rawQuery.specialite)?.value,
    wilaya: WILAYAS.some((w) => String(w.code) === rawQuery.wilaya) ? rawQuery.wilaya : undefined,
    mode: ['visio', 'cabinet'].find((v) => v === rawQuery.mode),
    langue: LANGUAGES.find((l) => l.value === rawQuery.langue)?.value,
    q: typeof rawQuery.q === 'string' ? rawQuery.q.trim().slice(0, 80) : undefined,
  }
  const { lang: raw } = await params
  const lang = isLang(raw) ? raw : 'fr'
  const bookings = cachedPractitioners({ specialty: q.specialite, wilaya: q.wilaya, mode: q.mode, language: q.langue, text: q.q?.slice(0, 80) })
  const wilaya = q.wilaya ? WILAYAS.find((w) => String(w.code) === q.wilaya)?.name : null
  // Une seule liste (Rad, 2026-11-15) : les praticiens réservables en ligne, puis les médecins de l’annuaire. Jamais de page vide.
  const [results, { cards: nearby, alternative }] = await Promise.all([
    bookings,
    q.mode === 'visio' ? { cards: [], alternative: false } : cachedHealthPlaces(q.wilaya, q.specialite, q.langue, q.q),
  ])
  return (
    <div className="praticiens">
      <section className="praticiens-hero">
        <div className="container">
          <p className="eyebrow">{tx('Santé')}</p>
          <h1>{tx('Trouver un praticien.')}</h1>
          <p className="auth-lead">{tx('Trouvez un professionnel de santé près de vous. Prenez rendez-vous en ligne quand le praticien le propose, sinon appelez-le.')}</p>
          <form className="praticiens-search" action={langPath(lang, '/praticiens')}>
            <label>
              <span>{tx('Spécialité')}</span>
              <select name="specialite" defaultValue={q.specialite ?? ''}>
                <option value="">{tx('Toutes')}</option>
                {groups.map((g) => (
                  <optgroup key={g} label={tx(g)}>
                    {SPECIALTIES.filter((s) => s.group === g).map((s) => (
                      <option key={s.value} value={s.value}>
                        {tx(s.label)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <label>
              <span>{tx('Où')}</span>
              <select name="wilaya" defaultValue={q.wilaya ?? ''}>
                <option value="">{tx('Toute l’Algérie')}</option>
                {[...WILAYAS].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map((w) => (
                  <option key={w.code} value={String(w.code)}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>{tx('Consultation')}</span>
              <select name="mode" defaultValue={q.mode ?? ''}>
                <option value="">{tx('Cabinet ou visio')}</option>
                <option value="cabinet">{tx('Au cabinet')}</option>
                <option value="visio">{tx('En visio')}</option>
              </select>
            </label>
            <label>
              <span>{tx('Langue')}</span>
              <select name="langue" defaultValue={q.langue ?? ''}>
                <option value="">{tx('Toutes')}</option>
                {LANGUAGES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {tx(l.label)}
                  </option>
                ))}
              </select>
            </label>
            <button className="button primary">{tx('Rechercher')}</button>
          </form>
        </div>
      </section>

      <section className="section container">
        <SponsoredList lang={lang} collection="practitioners" wilaya={q.wilaya} where={q.specialite ? { specialties: { in: [q.specialite] } } : undefined} />
        {results.length > 0 && (
          <p className="praticiens-count">
            {tx(results.length > 1 ? '{n} praticiens avec rendez-vous en ligne' : '{n} praticien avec rendez-vous en ligne', { n: results.length })}
            {q.specialite ? ` · ${tx(specialtyLabel(q.specialite))}` : ''}
            {wilaya ? ` · ${wilaya}` : ''}
          </p>
        )}
        {results.length > 0 && (
          <ul className="praticien-list">
            {results.map((p) => (
              <li key={p.slug} className="praticien-card">
                <div className="praticien-photo" {...lazyBg(tilePhoto(p.photo))} aria-hidden="true">
                  {!p.photo && p.name.replace(/^Dr\.?\s*/i, '').charAt(0)}
                </div>
                <div className="praticien-body">
                  <Link href={`/praticiens/${p.slug}`}>
                    <h2>{p.name}</h2>
                  </Link>
                  <p>{p.specialties.map((v) => tx(specialtyLabel(v))).join(' · ')}{p.specialties.some(isComplementary) ? tx(' (pratique complémentaire)') : ''}</p>
                  <p className="muted-line">{[p.address, p.city].filter(Boolean).join(', ')}</p>
                  <div className="praticien-tags">
                    {p.demo && <span className="chip chip-plain">{tx('Exemple')}</span>}
                    {p.verified && <span className="chip">{tx('Identité et diplôme vérifiés')}</span>}
                    {p.modes.includes('visio') && <span className="chip">{tx('Visio')}</span>}
                    {p.fee && <span className="chip chip-plain">{p.fee}</span>}
                    {!!p.languages.length && <span className="chip chip-plain">{p.languages.map((l) => tx(languageLabel(l))).join(' · ')}</span>}
                  </div>
                </div>
                <div className="praticien-next">
                  {p.next ? (
                    <>
                      <small>{tx('Prochaine disponibilité')}</small>
                      <b>{nextLabel(p.next)}</b>
                    </>
                  ) : (
                    <small>{tx('Pas de disponibilité dans les 30 jours')}</small>
                  )}
                  <Link className="button primary" href={`/praticiens/${p.slug}`}>
                    {tx('Prendre rendez-vous')}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="praticiens-empty">
          <h2>{alternative ? tx('Autres établissements de santé') : nearby.length ? tx('Adresses de l’annuaire') : results.length ? tx('Élargir la recherche') : tx('Aucun résultat pour ces critères')}{wilaya ? ` · ${wilaya}` : ''}</h2>
          {alternative && <p>{tx('La recherche n’a pas identifié de fiche pour la spécialité «')}{' '}{tx(specialtyLabel(q.specialite!))}{' '}{tx('». Vérifiez auprès de ces établissements avant de vous déplacer.')}</p>}
          {!alternative && !!nearby.length && <p>{tx('Consultez les coordonnées disponibles sur chaque fiche. La réservation en ligne n’est pas proposée pour ces adresses.')}</p>}
          {!!nearby.length && (
            <ul className="praticien-list">
              {nearby.map((p) => (
                <li key={p.slug} className="praticien-card">
                  <div className="praticien-photo" {...lazyBg(p.photo && !p.photo.includes('/images/lieu') ? tilePhoto(p.photo) : null)} aria-hidden="true">
                    {(!p.photo || p.photo.includes('/images/lieu')) && p.name.replace(/^(Dr\.?|Docteur|Cabinet|Clinique)\s*/i, '').charAt(0).toUpperCase()}
                  </div>
                  <div className="praticien-body">
                    <Link href={`/adresses/${p.slug}`}>
                      <h3>{p.name}</h3>
                    </Link>
                    <p>{tx(p.category)}</p>
                    <p className="muted-line">{p.city}</p>
                    <div className="praticien-tags">
                      <span className="chip chip-plain">{tx('Annuaire DALIL')}</span>
                      {!!p.languages.length && <span className="chip chip-plain">{p.languages.map((l) => tx(languageLabel(l))).join(' · ')}</span>}
                    </div>
                  </div>
                  <div className="praticien-next">
                    <Link className="button primary" href={`/adresses/${p.slug}`}>
                      {tx('Voir la fiche')}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p>
            <Link href={`/annuaire/sante-soins${q.wilaya ? `?wilaya=${q.wilaya}` : ''}`}>{tx('Tous les établissements de santé ›')}</Link>
          </p>
          <Link className="button outline" href="/connexion/professionnel">
            {tx('Vous êtes praticien ? Activez la prise de rendez-vous')}
          </Link>
        </div>
      </section>
      <FaqBlock lang={lang} path="/praticiens" />
    </div>
  )
}

// Listes mises en cache (4 déc. 2026, gardé à la restauration du 5 déc.) : la base n’est lue qu’une fois par heure (lieux) ou toutes les 5 min (créneaux), pas à chaque visite.
const cachedHealthPlaces = unstable_cache(healthPlaces, ['sante-lieux-v3'], { revalidate: 3600, tags: ['places'] })
const cachedPractitioners = unstable_cache((q: Parameters<typeof searchPractitioners>[0]) => searchPractitioners(q), ['sante-praticiens-v2'], { revalidate: 300, tags: ['practitioners'] })

export default withSectionGate(Practitioners, () => '/praticiens')
