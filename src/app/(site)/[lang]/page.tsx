import { withLang } from '@/platform/i18n/site'
import type { Metadata } from 'next'
import { pageMetadata } from '@/platform/seo/pages'
import { isLang } from '@/platform/i18n'
import { HomeView } from './HomeView'

export const revalidate = 604800 // 7 jours : la publication rafraîchit déjà la page à la demande (offre gratuite Vercel)

type Props = { params: Promise<{ lang: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  // Titre de marque seul (`absolute`) : jamais « DALIL · DALIL ».
  const m = await pageMetadata('/')({ params })
  return { ...m, title: { absolute: String(m.title) } }
}

async function Home({ params }: Props) {
  const { lang } = await params
  return <HomeView lang={isLang(lang) ? lang : 'fr'} />
}

export default withLang(Home)
