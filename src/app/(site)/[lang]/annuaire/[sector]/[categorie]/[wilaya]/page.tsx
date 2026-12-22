import { categoryLabel, isLang, sectorTitle } from '@/platform/i18n'
import type { Metadata } from 'next'
import { searchPlaces } from '@/modules/annuaire'
import { asLang, ficheMetadata } from '@/platform/seo/metadata'
import { categoryBySlug, categoryPath, wilayaBySlug } from '@/platform/referentiel/slug'
import { CategoryPage } from '../CategoryPage'
import { withSectionGate } from '@/platform/ui/SectionGate'

const deWilaya = (n: string) => (/^[AEIOUYÀÂÉÈÊÎÔÛ]/i.test(n) ? `d’${n}` : `de ${n}`)

type Props = { params: Promise<{ sector: string; categorie: string; wilaya: string; lang: string }> }
export const revalidate = 604800 // 7 jours : la publication rafraîchit déjà la page à la demande (offre gratuite Vercel)
// Sans generateStaticParams, Next 16 recalcule la page à chaque visite malgré `revalidate`.
// Liste vide : aucune page au build, chacune mise en cache (ISR) à sa première visite.
export const generateStaticParams = async () => []

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { sector, categorie, wilaya, lang } = await params
  const f = categoryBySlug(sector, categorie)
  const w = wilayaBySlug(wilaya)
  if (!f || !w) return {}
  const L = asLang(lang)
  const c = categoryLabel(f.category, L)
  const s = sectorTitle(f.sector.title, L)
  // Une combinaison sans adresse reste utile au visiteur mais n’est pas proposée aux moteurs (contenu non spécifique).
  const { total } = await searchPlaces({ sector: f.sector.slug, category: f.category, wilaya: String(w.code) }, 1)
  return {
    ...ficheMetadata({
      lang: L,
      path: categoryPath(f.sector.slug, f.category, w.code),
      image: '/og.png',
      title: { fr: `${c} à ${w.name} — ${s}`, en: `${c} in ${w.name} — ${s}`, ar: `${c} في ${w.name} — ${s}` }[L],
      description: {
        fr: `${c} dans la wilaya ${deWilaya(w.name)} : adresses, contacts et statut de vérification DALIL.`,
        en: `${c} in the wilaya of ${w.name}: addresses, contact details and DALIL verification status.`,
        ar: `${c} في ولاية ${w.name}: العناوين ومعلومات الاتصال وحالة التحقق من دليل.`,
      }[L],
    }),
    robots: total ? undefined : { index: false, follow: true },
  }
}

async function Page({ params }: Props) {
  const { lang, sector, categorie, wilaya } = await params
  return <CategoryPage lang={isLang(lang) ? lang : 'fr'} sector={sector} categorie={categorie} wilaya={wilaya} />
}

export default withSectionGate(Page, (p) => `/annuaire/${p.sector}/${p.categorie}/${p.wilaya}`)
