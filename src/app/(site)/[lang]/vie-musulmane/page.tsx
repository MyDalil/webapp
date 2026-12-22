import { serverTx } from '@/platform/i18n/site'
import { pageMetadata } from '@/platform/seo/pages'
import { Icon } from '@/platform/ui/Icon'
import Link from '@/platform/ui/Link'
import { searchPlaces } from '@/modules/annuaire'
import { NearMe } from '@/modules/recherche/ui'
import { RUBRICS } from '@/platform/shell/nav'
import { HubHero } from '@/platform/ui/HubHero'
import { PHOTOS, wikiPhoto } from '@/platform/referentiel/photos'
import { lazyBg } from '@/platform/ui/lazyBg'
import { withSectionGate } from '@/platform/ui/SectionGate'

export const generateMetadata = pageMetadata('/vie-musulmane')
export const revalidate = 604800 // 7 jours : la publication rafraîchit déjà la page à la demande (offre gratuite Vercel)

/**
 * Porte de la rubrique Vie musulmane (même place que /services, /explorer…) : les entrées du menu, validées par Saïd,
 * avec le nombre d’adresses et une photo réelle de chaque catégorie ; « Autour de moi » pour la mosquée la plus proche.
 */
/** Photo libre de repli quand la catégorie n’a pas encore de photo de lieu (même sujet seulement). */
// Photos choisies (Rad, 2026-10-30 : des images, pas des pictogrammes) ; prioritaires sur la photo d’une fiche au hasard.
const FALLBACK: Record<string, string> = { 'Hajj & Omra': PHOTOS.kaaba.src, 'Écoles coraniques': PHOTOS.coran.src, 'Librairies islamiques': PHOTOS['librairie-islamique'].src, 'Associations caritatives et entraide': PHOTOS.iftar.src, 'Pompes funèbres musulmanes et toilette mortuaire': PHOTOS.cimetiere.src }

async function VieMusulmane() {
  const tx = serverTx()
  const rubric = RUBRICS.find((r) => r.key === 'musulmane')
  const entries = rubric?.entries ?? []
  const tiles = await Promise.all(
    entries.map(async ([href, icon, title, sub]) => {
      const category = new URL(href, 'https://www.mydalil.com').searchParams.get('category')
      const r = category ? await searchPlaces({ sector: 'mosquees-priere', category }, 1) : null
      const p = r?.places[0]
      return { href, icon, title, sub, count: r?.total ?? null, photo: FALLBACK[category ?? title] ?? (p && !p.photo.startsWith('/images/lieu') && !p.photo.includes('/images/algeria/') ? p.photo : PHOTOS['djamaa-el-kebir'].src), cover: p?.cover ?? null, credit: p?.credit ?? null, name: p?.name ?? '' }
    }),
  )
  // Photo d’en-tête : seulement une photo libre créditée (licence).
  const pick = tiles.find((t) => t.credit && t.cover)
  const hero = pick ? { photo: pick.cover, credit: pick.credit, name: pick.name } : null
  return (
    <div className="xp">
      <HubHero eyebrow={tx('Vie musulmane')} title={tx('Prier, apprendre, s’entraider.')} lead={tx('Mosquées, enseignement coranique, Hajj et Omra, librairies, entraide et funérailles, partout en Algérie.')} photo={hero?.photo} credit={hero ? `${hero.name} · ${hero.credit}` : null}>
        <NearMe text="mosquée" label={tx('Mosquées autour de moi')} className="near-me-home" />
      </HubHero>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <h2>{tx('Que cherchez-vous ?')}</h2>
              <p className="section-lead">{tx('Choisissez une rubrique pour trouver le bon lieu ou le bon guide.')}</p>
            </div>
            {rubric?.feature && (
              <Link className="button outline" href={rubric.feature.href}>
                {tx(rubric.feature.title)}
              </Link>
            )}
          </div>
          <ul className="vm-grid">
            {tiles.map((t) => (
              <li key={t.href}>
                <Link href={t.href} className="vm-tile">
                  <span className={`vm-img${t.photo ? '' : ' is-icon'}`} {...lazyBg(wikiPhoto(t.photo))}>
                    {!t.photo && <Icon name={t.icon} />}
                  </span>
                  <span className="vm-body">
                    <b>{tx(t.title)}</b>
                    <small>
                      {tx(t.sub)}
                      {t.count ? ` · ${tx(t.count > 1 ? '{n} adresses' : '{n} adresse', { n: t.count.toLocaleString('fr-FR') })}` : ''}
                    </small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}

export default withSectionGate(VieMusulmane, () => '/vie-musulmane')
