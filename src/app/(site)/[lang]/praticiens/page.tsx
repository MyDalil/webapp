import { LOCALE } from '@/platform/shell/dashboard/textCore'
import { pageLang, serverTx } from '@/platform/i18n/site'
import { pageMetadata } from '@/platform/seo/pages'
import { unstable_cache } from 'next/cache'
import { isLang, langPath } from '@/platform/i18n'
import Link from '@/platform/ui/Link'
import { FaqBlock } from '@/modules/contenus/ui'
import { SponsoredList } from '@/modules/pros/ui'
import { LANGUAGES, SPECIALTIES, directorySpecialty, isComplementary, searchPractitioners, specialtyLabel } from '@/modules/sante'
import { linesBySlugs, searchPlaces } from '@/modules/annuaire'
import { ResultLine } from '@/modules/annuaire/ui'
import { WILAYAS } from '@/platform/referentiel/catalog'
import { BIG_CITIES } from '@/platform/referentiel/villes'
import { MoreFilters } from '@/platform/ui/MoreFilters'
import { Line } from '@/platform/ui/Line'
import { withSectionGate } from '@/platform/ui/SectionGate'
import { tilePhoto } from '@/platform/referentiel/photos'

export const generateMetadata = pageMetadata('/praticiens')
export const dynamic = 'force-dynamic'

type Q = { specialite?: string; wilaya?: string; mode?: string; langue?: string; q?: string }
const TZ = 'Africa/Algiers'
const nextLabel = (iso: string) => new Intl.DateTimeFormat(LOCALE[pageLang()], { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(new Date(iso))
const groups = [...new Set(SPECIALTIES.map((s) => s.group))]
/** Même présentation que la recherche : nom clair, métier, ville, adresse, appeler, y aller. */
const linesOf = async (places: { slug: string }[]) => {
  const lines = await linesBySlugs(places.map((p) => p.slug))
  return places.flatMap((p) => lines.get(p.slug) ?? [])
}
// Seule une catégorie dédiée ou une mention dans le nom permet de rapprocher une adresse de la spécialité.
type Ville = { code: string; ville: string; lines: Awaited<ReturnType<typeof linesOf>> }
async function healthPlaces(wilaya?: string, specialty?: string, language?: string, text?: string): Promise<{ groups: Ville[]; alternative: boolean }> {
  const match = directorySpecialty(specialty)
  const inCity = async (code: string | undefined, max: number) => {
    const { places } = await searchPlaces({ sector: 'sante-soins', category: match.category, wilaya: code, q: text || match.term }, 120)
    const eligible = places.filter((p) => ['Médecins', 'Dentistes', 'Cliniques', 'Hôpitaux', 'Hijama'].includes(p.category) && (!language || p.languages.includes(language)))
    return linesOf(eligible.filter((p) => match.test(p)).slice(0, max))
  }
  const name = (code: string) => WILAYAS.find((w) => String(w.code) === code)?.name ?? ''
  // Sans wilaya choisie : quelques adresses par grande ville, rangées sous leur ville (24 déc. 2026) — jamais des villes mélangées.
  if (!wilaya) {
    const groups = await Promise.all(BIG_CITIES.map(async (code) => ({ code, ville: name(code), lines: await inCity(code, 4) })))
    return { groups: groups.filter((g) => g.lines.length), alternative: false }
  }
  const lines = await inCity(wilaya, 12)
  if (lines.length || !specialty || language || text) return { groups: lines.length ? [{ code: wilaya, ville: name(wilaya), lines }] : [], alternative: false }
  // Aucun résultat exact : montrer des établissements locaux clairement séparés, sans élargir la wilaya.
  const other = await searchPlaces({ sector: 'sante-soins', wilaya }, 120)
  const near = await linesOf(other.places.filter((p) => ['Cliniques', 'Hôpitaux'].includes(p.category)).slice(0, 6))
  return { groups: near.length ? [{ code: wilaya, ville: name(wilaya), lines: near }] : [], alternative: near.length > 0 }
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
  const [results, { groups: nearby, alternative }] = await Promise.all([
    bookings,
    q.mode === 'visio' ? { groups: [], alternative: false } : cachedHealthPlaces(q.wilaya, q.specialite, q.langue, q.q),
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
            <MoreFilters active={[q.mode, q.langue].filter(Boolean).length}>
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
            </MoreFilters>
            <button className="button primary">{tx('Rechercher')}</button>
          </form>
        </div>
      </section>

      <section className="section container">
        <SponsoredList lang={lang} collection="practitioners" wilaya={q.wilaya} where={q.specialite ? { specialties: { in: [q.specialite] } } : undefined} />
        {results.length > 0 && (
          <div className="list-block">
            <h2 className="list-title">
              {tx('Rendez-vous en ligne')}
              {wilaya ? ` · ${wilaya}` : ''}
            </h2>
            <ul className="sr-list">
              {results.map((p) => (
                <li key={p.slug}>
                  <Line
                    href={`/praticiens/${p.slug}`}
                    icon="stethoscope"
                    photo={tilePhoto(p.photo)}
                    title={p.name}
                    tag={p.demo ? tx('Exemple') : null}
                    type={
                      <>
                        {p.specialties.map((v) => tx(specialtyLabel(v))).join(', ')}
                        {p.specialties.some(isComplementary) ? tx(' (pratique complémentaire)') : ''} · <bdi>{p.city}</bdi>
                        {p.verified && (
                          <>
                            {' · '}
                            <b>{tx('Identité et diplôme vérifiés')}</b>
                          </>
                        )}
                      </>
                    }
                    detail={p.next ? tx('Prochain créneau : {date}', { date: nextLabel(p.next) }) : tx('Pas de disponibilité dans les 30 jours')}
                  >
                    <Link className="is-primary" href={`/praticiens/${p.slug}`}>
                      {tx('Prendre rendez-vous')}
                    </Link>
                  </Line>
                </li>
              ))}
            </ul>
          </div>
        )}
        {alternative && <p className="list-note">{tx('La recherche n’a pas identifié de fiche pour la spécialité «')}{' '}{tx(specialtyLabel(q.specialite!))}{' '}{tx('». Vérifiez auprès de ces établissements avant de vous déplacer.')}</p>}
        {nearby.map((g) => (
          <div className="list-block" key={g.ville}>
            <h2 className="list-title">
              {alternative ? tx('Autres établissements de santé') : tx('Médecins et cabinets')} · {g.ville}
              {!wilaya && (
                <Link href={`/praticiens?${new URLSearchParams({ ...(q.specialite ? { specialite: q.specialite } : {}), wilaya: g.code })}`}>{tx('Tout voir')} ›</Link>
              )}
            </h2>
            <ul className="sr-list">
              {g.lines.map((p) => (
                <li key={p.slug}>
                  <ResultLine p={p} />
                </li>
              ))}
            </ul>
          </div>
        ))}
        {!results.length && !nearby.length && <p className="list-note">{tx('Aucun résultat pour ces critères')}{wilaya ? ` · ${wilaya}` : ''}</p>}
        <div className="list-foot">
          <Link href={`/annuaire/sante-soins${q.wilaya ? `?wilaya=${q.wilaya}` : ''}`}>{tx('Tous les établissements de santé ›')}</Link>
          <Link href="/connexion/professionnel">{tx('Vous êtes praticien ? Activez la prise de rendez-vous')} ›</Link>
        </div>
      </section>
      <FaqBlock lang={lang} path="/praticiens" />
    </div>
  )
}

// Listes mises en cache (4 déc. 2026, gardé à la restauration du 5 déc.) : la base n’est lue qu’une fois par heure (lieux) ou toutes les 5 min (créneaux), pas à chaque visite.
const cachedHealthPlaces = unstable_cache(healthPlaces, ['sante-lieux-v5', 'villes'], { revalidate: 3600, tags: ['places'] })
const cachedPractitioners = unstable_cache((q: Parameters<typeof searchPractitioners>[0]) => searchPractitioners(q), ['sante-praticiens-v2'], { revalidate: 300, tags: ['practitioners'] })

export default withSectionGate(Practitioners, () => '/praticiens')
