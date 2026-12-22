import type { Metadata } from 'next'
import type { Lang } from '../i18n'
import { asLang, ficheMetadata } from './metadata'

/**
 * Titres et descriptions des pages fixes, dans les trois langues (22 déc. 2026, audit « peigne fin »).
 * `pageMetadata(route)` donne la page canonique dans SA langue et les adresses des deux autres : sans elles, un moteur
 * prend la version anglaise ou arabe pour une copie de la page française. Une page fixe indexable passe toujours par ici
 * (`pages.test.ts`).
 */
type Text = { title: string; description: string }
export const PAGE_SEO: Record<string, Record<Lang, Text>> = {
  '/': {
    fr: { title: 'DALIL — Guide de l’Algérie', description: 'DALIL, le guide de confiance pour explorer, vivre et avancer en Algérie.' },
    en: { title: 'DALIL — Guide to Algeria', description: 'DALIL, the trusted guide to explore, live and get things done in Algeria.' },
    ar: { title: 'دليل — دليلك في الجزائر', description: 'دليل، الدليل الموثوق لاكتشاف الجزائر والعيش فيها وإنجاز معاملاتك.' },
  },
  '/annuaire': {
    fr: { title: 'Annuaire & Adresses', description: 'Des lieux utiles et des professionnels présentés avec des critères lisibles, secteur par secteur.' },
    en: { title: 'Directory & Addresses', description: 'Useful places and professionals across Algeria, listed sector by sector with clear criteria.' },
    ar: { title: 'الدليل والعناوين', description: 'أماكن مفيدة ومهنيون في كل الجزائر، مرتبون حسب القطاع وبمعايير واضحة.' },
  },
  '/annonces': {
    fr: { title: 'Annonces — immobilier, emploi, véhicules, objets', description: 'Annonces contrôlées par DALIL dans toute l’Algérie : immobilier, emploi, véhicules et objets. Échanges dans la messagerie DALIL.' },
    en: { title: 'Classifieds — property, jobs, vehicles, items', description: 'Classified ads checked by DALIL across Algeria: property, jobs, vehicles and items. Messages stay on DALIL.' },
    ar: { title: 'إعلانات — عقارات، وظائف، مركبات، أغراض', description: 'إعلانات يراقبها دليل في كل الجزائر: عقارات ووظائف ومركبات وأغراض. المراسلة داخل دليل.' },
  },
  '/services': {
    fr: { title: 'Services à domicile', description: 'Ménage, bricolage, garde d’enfants, cours coraniques, coach sportif… Décrivez votre besoin : DALIL vous indique les professionnels disponibles dans votre zone.' },
    en: { title: 'Home services', description: 'Cleaning, repairs, childcare, Quran lessons, sports coaching… Describe what you need: DALIL shows the professionals available in your area.' },
    ar: { title: 'خدمات منزلية', description: 'تنظيف، أشغال، رعاية أطفال، دروس قرآن، تدريب رياضي… صف حاجتك: يدلك دليل على المهنيين المتاحين في منطقتك.' },
  },
  '/praticiens': {
    fr: { title: 'Trouver un praticien', description: 'Trouvez un professionnel de santé près de vous : coordonnées, et rendez-vous en ligne chez les praticiens qui le proposent.' },
    en: { title: 'Find a health professional', description: 'Find a health professional near you: contact details, and online booking where the practitioner offers it.' },
    ar: { title: 'ابحث عن طبيب', description: 'اعثر على مهني صحة قريب منك: معلومات الاتصال، والحجز عبر الإنترنت لدى من يوفره.' },
  },
  '/demarches': {
    fr: { title: 'Démarches en Algérie', description: 'Passeport, changement de résidence, auto-entrepreneur, administrations, ambassades : les étapes, les pièces et les sites officiels, sources datées.' },
    en: { title: 'Official procedures in Algeria', description: 'Passport, change of residence, self-employment, public offices, embassies: steps, documents and official websites, with dated sources.' },
    ar: { title: 'الإجراءات الإدارية في الجزائر', description: 'جواز السفر، تغيير الإقامة، المقاول الذاتي، الإدارات، السفارات: الخطوات والوثائق والمواقع الرسمية، بمصادر مؤرخة.' },
  },
  '/demarches/consulats': {
    fr: { title: 'Ambassades et consulats d’Algérie dans le monde', description: 'Adresse, téléphone, email, site officiel, territoire couvert et services en ligne de chaque ambassade et consulat d’Algérie.' },
    en: { title: 'Algerian embassies and consulates worldwide', description: 'Address, phone, email, official website, area covered and online services of every Algerian embassy and consulate.' },
    ar: { title: 'سفارات وقنصليات الجزائر في العالم', description: 'العنوان والهاتف والبريد والموقع الرسمي والمنطقة المشمولة والخدمات الإلكترونية لكل سفارة وقنصلية جزائرية.' },
  },
  '/guides': {
    fr: { title: 'Guides pratiques', description: 'Sorties, bonnes adresses, vie quotidienne et projets en Algérie : un guide par sujet, étape par étape, avec ses sources.' },
    en: { title: 'Practical guides', description: 'Outings, good addresses, daily life and projects in Algeria: one guide per topic, step by step, with its sources.' },
    ar: { title: 'أدلة عملية', description: 'خرجات وعناوين جيدة وحياة يومية ومشاريع في الجزائر: دليل لكل موضوع، خطوة بخطوة، مع المصادر.' },
  },
  '/installation': {
    fr: { title: 'S’installer & Vivre en Algérie', description: 'Des parcours concrets selon votre situation, votre ville et vos priorités : logement, école, santé, transport, vie quotidienne.' },
    en: { title: 'Settling & Living in Algeria', description: 'Practical paths for your situation, city and priorities: housing, school, health, transport and daily life.' },
    ar: { title: 'الاستقرار والعيش في الجزائر', description: 'مسارات عملية حسب وضعك ومدينتك وأولوياتك: السكن والمدرسة والصحة والنقل والحياة اليومية.' },
  },
  '/label': {
    fr: { title: 'Label DALIL Excellence', description: 'Le label indépendant qui distingue l’excellence : une décision documentée, qui ne s’achète pas.' },
    en: { title: 'DALIL Excellence label', description: 'The independent label that recognises excellence: a documented decision that cannot be bought.' },
    ar: { title: 'علامة دليل للتميز', description: 'العلامة المستقلة التي تكرم التميز: قرار موثق لا يُشترى.' },
  },
  '/proposer': {
    fr: { title: 'Contribuer', description: 'Proposez un lieu, corrigez une information ou partagez un média. Chaque contribution est vérifiée avant publication.' },
    en: { title: 'Contribute', description: 'Suggest a place, correct information or share a photo. Every contribution is checked before it is published.' },
    ar: { title: 'ساهم', description: 'اقترح مكانًا أو صحح معلومة أو شارك صورة. تُراجع كل مساهمة قبل نشرها.' },
  },
  '/que-faire-ce-week-end': {
    fr: { title: 'Que faire ce week-end ?', description: 'Événements, sorties et lieux à visiter ce week-end en Algérie, par wilaya, avec des informations datées et sourcées.' },
    en: { title: 'What to do this weekend?', description: 'Events, outings and places to visit this weekend in Algeria, by wilaya, with dated and sourced information.' },
    ar: { title: 'ماذا تفعل في نهاية الأسبوع؟', description: 'فعاليات وخرجات وأماكن للزيارة في نهاية الأسبوع في الجزائر، حسب الولاية، بمعلومات مؤرخة وموثقة.' },
  },
  '/vie-musulmane': {
    fr: { title: 'Vie musulmane en Algérie', description: 'Mosquées et salles de prière, enseignement coranique, Hajj et Omra, librairies islamiques, entraide, funérailles musulmanes.' },
    en: { title: 'Muslim life in Algeria', description: 'Mosques and prayer rooms, Quran teaching, Hajj and Umrah, Islamic bookshops, mutual aid, Muslim funerals.' },
    ar: { title: 'الحياة الإسلامية في الجزائر', description: 'مساجد ومصليات، تعليم القرآن، الحج والعمرة، مكتبات إسلامية، تكافل، وجنائز إسلامية.' },
  },
  '/vie-pratique': {
    fr: { title: 'Vie pratique', description: 'Que vous habitiez en Algérie, soyez de passage ou prépariez une installation : explorez les sujets qui vous concernent.' },
    en: { title: 'Everyday life', description: 'Whether you live in Algeria, are visiting or preparing to settle: explore the topics that concern you.' },
    ar: { title: 'الحياة العملية', description: 'سواء كنت تعيش في الجزائر أو تزورها أو تستعد للاستقرار فيها: اكتشف المواضيع التي تهمك.' },
  },
  '/explorer': {
    fr: { title: 'L’Algérie, selon vos envies', description: 'Une sortie en famille, une bonne adresse, un service ou un nouveau projet. Le guide s’explore à votre rythme.' },
    en: { title: 'Algeria, your way', description: 'A family outing, a good address, a service or a new project. Explore the guide at your own pace.' },
    ar: { title: 'الجزائر حسب رغبتك', description: 'خرجة عائلية أو عنوان جيد أو خدمة أو مشروع جديد. استكشف الدليل على مهلك.' },
  },
  '/business-emploi': {
    fr: { title: 'Business & emploi', description: 'Des repères pour entreprendre, investir et travailler en Algérie.' },
    en: { title: 'Business & jobs', description: 'Guidance to start a business, invest and work in Algeria.' },
    ar: { title: 'أعمال ووظائف', description: 'معالم للمقاولة والاستثمار والعمل في الجزائر.' },
  },
}

type Params = { params: Promise<{ lang: string }> }

/** Métadonnées d’une page fixe : `export const generateMetadata = pageMetadata('/annonces')`. */
export const pageMetadata =
  (route: keyof typeof PAGE_SEO) =>
  async ({ params }: Params): Promise<Metadata> => {
    const lang = asLang((await params).lang)
    return ficheMetadata({ lang, path: route, ...PAGE_SEO[route][lang], image: '/og.png' })
  }
