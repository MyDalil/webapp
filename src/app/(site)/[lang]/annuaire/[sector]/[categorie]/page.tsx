import { categoryLabel, isLang, sectorTitle } from '@/platform/i18n'
import type { Metadata } from 'next'
import { categoryBySlug, categoryPath } from '@/platform/referentiel/slug'
import { asLang, ficheMetadata } from '@/platform/seo/metadata'
import { CategoryPage } from './CategoryPage'
import { withSectionGate } from '@/platform/ui/SectionGate'

type Props = { params: Promise<{ sector: string; categorie: string; lang: string }> }
export const revalidate = 604800 // 7 jours : la publication rafraîchit déjà la page à la demande (offre gratuite Vercel)
// Sans generateStaticParams, Next 16 recalcule la page à chaque visite malgré `revalidate`.
// Liste vide : aucune page au build, chacune mise en cache (ISR) à sa première visite.
export const generateStaticParams = async () => []

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { sector, categorie, lang } = await params
  const f = categoryBySlug(sector, categorie)
  if (!f) return {}
  const L = asLang(lang)
  const c = categoryLabel(f.category, L)
  const s = sectorTitle(f.sector.title, L)
  return ficheMetadata({
    lang: L,
    path: categoryPath(f.sector.slug, f.category),
    image: '/og.png',
    title: { fr: `${c} en Algérie — ${s}`, en: `${c} in Algeria — ${s}`, ar: `${c} في الجزائر — ${s}` }[L],
    description: {
      fr: `${c} dans toutes les wilayas d’Algérie : adresses, contacts et statut de vérification DALIL.`,
      en: `${c} in every wilaya of Algeria: addresses, contact details and DALIL verification status.`,
      ar: `${c} في كل ولايات الجزائر: العناوين ومعلومات الاتصال وحالة التحقق من دليل.`,
    }[L],
  })
}

async function Page({ params }: Props) {
  const { lang, sector, categorie } = await params
  return <CategoryPage lang={isLang(lang) ? lang : 'fr'} sector={sector} categorie={categorie} />
}

export default withSectionGate(Page, (p) => `/annuaire/${p.sector}/${p.categorie}`)
