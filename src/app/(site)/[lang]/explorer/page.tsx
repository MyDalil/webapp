import { pageMetadata } from '@/platform/seo/pages'
import { notFound } from 'next/navigation'
import { hubByRoute } from '@/modules/contenus'
import { HubView } from '@/modules/contenus/ui'
import { withSectionGate } from '@/platform/ui/SectionGate'

const hub = hubByRoute('/explorer')

export const generateMetadata = pageMetadata('/explorer')

function Page() {
  if (!hub) notFound()
  return <HubView hub={hub} />
}

export default withSectionGate(Page, () => '/explorer')
