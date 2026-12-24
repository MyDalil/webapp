import { serverTx } from '@/platform/i18n/site'
import { categoryLabel, sectorTitle, type Lang } from '@/platform/i18n'
import Link from '@/platform/ui/Link'
import { notFound } from 'next/navigation'
import { getPlaceCounts, listCard, searchPlaces } from '@/modules/annuaire'
import { CategoryTiles, CityLinks, Directory } from '@/modules/annuaire/ui'
import { FaqBlock } from '@/modules/contenus/ui'
import { SponsoredList } from '@/modules/pros/ui'
import { categoryBySlug, categoryPath, wilayaBySlug } from '@/platform/referentiel/slug'
import { HeadPhoto } from '@/platform/ui/HeadPhoto'
import { headPhoto } from '@/platform/referentiel/headPhotos'

/**
 * Page d’une catégorie de l’annuaire, nationale ou dans une wilaya (référencement : « Hôpitaux à Oran »).
 * Jamais vide (décision de Rad, 2026-10-26) : sans adresse ici, la catégorie dans tout le pays, puis la rubrique.
 */
export async function CategoryPage({ sector, categorie, wilaya, lang = 'fr' }: { sector: string; categorie: string; wilaya?: string; lang?: Lang }) {
  const tx = serverTx()
  const found = categoryBySlug(sector, categorie)
  const w = wilaya ? wilayaBySlug(wilaya) : null
  if (!found || (wilaya && !w)) notFound()
  const { sector: s, category } = found
  const here = await searchPlaces({ sector: s.slug, category, wilaya: w ? String(w.code) : undefined })
  const national = w && !here.total ? await searchPlaces({ sector: s.slug, category }) : null
  const fallback = !here.total && !national?.total ? await searchPlaces({ sector: s.slug }) : null
  const shown = here.total ? here : national?.total ? national : fallback!
  const counts = await getPlaceCounts()
  return (
    <>
      <Directory
        places={shown.places.map(listCard)}
        total={shown.total}
        initialSector={s.slug}
        initialCategory={here.total || national?.total ? category : ''}
        initialWilaya={here.total && w ? w.name : ''}
        counts={w ? undefined : Object.fromEntries(Object.entries(counts.wilayaCategory).flatMap(([name, by]) => (by[category] ? [[name, by[category]]] : [])))}
        photo={<HeadPhoto photo={headPhoto(s.slug, category)} />}
        intro={
          <>
        <p className="eyebrow">
          <Link href="/annuaire">{{ fr: 'Annuaire', en: 'Directory', ar: 'دليل العناوين' }[lang]}</Link> › <Link href={`/annuaire/${s.slug}`}>{sectorTitle(s.title, lang)}</Link>
          {w && (
            <>
              {' '}
              › <Link href={categoryPath(s.slug, category)}>{categoryLabel(category, lang)}</Link>
            </>
          )}
        </p>
        <h1>{categoryLabel(category, lang)}{w ? ` — ${w.name}` : { fr: ' en Algérie', en: ' in Algeria', ar: ' في الجزائر' }[lang]}</h1>
        <p className="auth-lead">
          {here.total
            ? w
              ? tx('Appelez, ou lancez l’itinéraire en un geste.')
              : tx('Dans {n} wilayas. Appelez, ou lancez l’itinéraire en un geste.', { n: Object.values(counts.wilayaCategory).filter((by) => by[category]).length })
            : national?.total
              ? tx('Pas encore d’adresse « {category} » dans la wilaya de {name}. Voici celles du reste du pays.', { category, name: w!.name })
              : tx('Pas encore d’adresse « {category} ». Voici les autres adresses de la rubrique {title}.', { category, title: s.title })}
        </p>
          </>
        }
        nav={<CategoryTiles lang={lang} counts={counts.category} sector={s.slug} categories={s.categories} active={category} wilaya={w ? Number(w.code) : null} />}
        sponsored={<SponsoredList lang={lang} collection="places" wilaya={w ? w.code : null} where={{ category: { equals: category } }} />}
        foot={<CityLinks lang={lang} sector={s.slug} active={category} wilaya={w ? Number(w.code) : null} />}
      />
      <FaqBlock lang={lang} path={categoryPath(s.slug, category, w ? w.code : undefined)} />
    </>
  )
}
