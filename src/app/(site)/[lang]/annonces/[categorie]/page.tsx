import { isLang } from '@/platform/i18n'
import type { Metadata } from 'next'
import { asLang, ficheMetadata } from '@/platform/seo/metadata'
import { notFound } from 'next/navigation'
import { category, type SearchQuery } from '@/modules/annonces'
import { Browse } from '../Browse'
import { withSectionGate } from '@/platform/ui/SectionGate'

export const dynamic = 'force-dynamic'
const CLASSIFIED_LABEL: Record<string, { fr: string; en: string; ar: string }> = {
  immobilier: { fr: 'immobilier', en: 'Property', ar: 'عقارية' },
  emploi: { fr: 'emploi', en: 'Job', ar: 'وظائف' },
  vehicules: { fr: 'véhicules', en: 'Vehicle', ar: 'مركبات' },
  objets: { fr: 'objets', en: 'Item', ar: 'أغراض' },
}

type Props = { params: Promise<{ categorie: string; lang: string }>; searchParams: Promise<SearchQuery> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { categorie, lang } = await params
  const c = category(categorie)
  if (!c) return {}
  const L = asLang(lang)
  const label = CLASSIFIED_LABEL[c.value]?.[L] ?? c.label.toLowerCase()
  const text = {
    fr: { title: `Annonces ${label} en Algérie`, description: c.lead },
    en: { title: `${label} classifieds in Algeria`, description: `${label} classified ads in Algeria, checked by DALIL before publication.` },
    ar: { title: `إعلانات ${label} في الجزائر`, description: `إعلانات ${label} في الجزائر، يراجعها دليل قبل النشر.` },
  }[L]
  return ficheMetadata({ lang: L, path: `/annonces/${c.value}`, ...text, image: '/og.png' })
}

async function AnnoncesCategorie({ params, searchParams }: Props) {
  const { categorie, lang } = await params
  const c = category(categorie)
  if (!c) notFound()
  return <Browse q={await searchParams} fixedCategory={c.value} lang={isLang(lang) ? lang : 'fr'} />
}

export default withSectionGate(AnnoncesCategorie, (p) => `/annonces/${p.categorie}`)
