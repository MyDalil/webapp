import { pageMetadata } from '@/platform/seo/pages'
import { isLang } from '@/platform/i18n'
import { Browse, type BrowseQuery } from './Browse'
import { withSectionGate } from '@/platform/ui/SectionGate'

export const generateMetadata = pageMetadata('/services')
export const dynamic = 'force-dynamic'

async function Services({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<BrowseQuery> }) {
  const { lang } = await params
  return <Browse q={await searchParams} lang={isLang(lang) ? lang : 'fr'} />
}

export default withSectionGate(Services, () => '/services')
