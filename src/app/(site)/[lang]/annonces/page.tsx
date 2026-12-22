import { pageMetadata } from '@/platform/seo/pages'
import { isLang } from '@/platform/i18n'
import type { SearchQuery } from '@/modules/annonces'
import { Browse } from './Browse'
import { withSectionGate } from '@/platform/ui/SectionGate'

export const dynamic = 'force-dynamic'
export const generateMetadata = pageMetadata('/annonces')

async function Annonces({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<SearchQuery> }) {
  const { lang } = await params
  return <Browse q={await searchParams} lang={isLang(lang) ? lang : 'fr'} />
}

export default withSectionGate(Annonces, () => '/annonces')
