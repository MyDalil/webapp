import { pageLang, serverTx } from '@/platform/i18n/site'
import { categoryLabel, sectorTitle, type Lang } from '@/platform/i18n'
import Link from '@/platform/ui/Link'
import { Icon, IconLabel } from '@/platform/ui/Icon'
import { categoryPath } from '@/platform/referentiel/slug'
import { PhotoTiles } from '@/platform/ui/PhotoTiles'
import { PHOTOS } from '@/platform/referentiel/photos'
import { categoryHeadPhoto, headPhoto } from '@/platform/referentiel/headPhotos'

/** Pictogramme d’une sous-catégorie ; sans entrée ici, celui de la rubrique. */
const ICON: Record<string, string> = {
  Crèches: 'baby', 'Écoles primaires': 'book', Collèges: 'books', Lycées: 'school', Universités: 'building', 'Formation professionnelle': 'wrench',
  'Écoles de langues': 'globe', Dentistes: 'tooth', 'Stations-service': 'drop', 'Lavage auto': 'brush', 'Pièces et accessoires auto': 'box', Tribunaux: 'shield',
  'Sécurité sociale': 'heart', 'Impôts et douanes': 'cash', 'Wilayas et daïras': 'building', 'Services municipaux': 'users', Ministères: 'globe', 'Auto-écoles': 'car', 'Écoles coraniques': 'mosque', Médecins: 'stethoscope', 
  Vétérinaires: 'paw', Restaurants: 'utensils', Cafés: 'cup', 'Salons de thé': 'cup', Hôtels: 'home', 'Salles de sport': 'dumbbell', Mosquées: 'mosque',
  'Bureaux de poste': 'mail', Ambassades: 'globe', Consulats: 'passport', Banques: 'cash', Librairies: 'books', Habillement: 'shirt', Plages: 'sun',
  Parcs: 'leaf', Jardins: 'leaf', 'Services automobiles': 'car', 'Location de véhicules': 'key', Déménagement: 'truck', Artisans: 'wrench',
  Cliniques: 'hospital',
  Hôpitaux: 'hospital',
  Laboratoires: 'flask',
  Pharmacies: 'pill',
  Hijama: 'drop',
  'Restaurants familiaux': 'users',
  'Pâtisseries': 'cup',
  'Glaciers': 'cup',
  'Traiteurs': 'utensils',
  'Spas': 'drop',
  'Hammams': 'spray',
  'Soins esthétiques': 'brush',
  'Clubs sportifs': 'dumbbell',
  'Installations sportives': 'dumbbell',
  'Salles de sport pour femmes': 'dumbbell',
  'Piscines non mixtes': 'drop',
  'Agences immobilières': 'home',
  'Programmes immobiliers': 'building',
  'Gestion locative': 'key',
  'Résidences': 'building',
  'Maisons d’hôtes': 'home',
  'Agences de voyages': 'globe',
  'Omra': 'kaaba',
  'Hajj': 'kaaba',
  'Musées': 'building',
  'Monuments et sites historiques': 'star',
  'Sites archéologiques': 'building',
  'Parcs naturels et réserves': 'leaf',
  'Cascades, gorges et grottes': 'drop',
  'Lacs et oasis': 'drop',
  'Bibliothèques': 'books',
  'Activités familiales': 'users',
  'Salles de prière': 'mosque',
  'Instituts d’arabe et de sciences islamiques': 'school',
  'Librairies islamiques': 'books',
  'Associations caritatives et entraide': 'heart',
  'Pompes funèbres musulmanes et toilette mortuaire': 'moon',
  'Agences Omra & Hajj': 'kaaba',
  'Alimentation': 'utensils',
  'Équipement de la maison': 'sofa',
  'Mode modeste': 'shirt',
  'Moutons de l’Aïd': 'paw',
  'Transporteurs': 'truck',
  'Gares et stations': 'ticket',
  'Architectes': 'pen',
  'Construction': 'building',
  'Rénovation': 'brush',
  'Entretien': 'spray',
  'Avocats': 'shield',
  'Notaires': 'clipboard',
  'Comptables': 'cash',
  'Conseil aux entreprises': 'briefcase',
  'Offices du tourisme': 'globe',
  'Contacts utiles et urgences': 'phone',
}
const SECTOR_ICON: Record<string, string> = {
  'education-formation': 'school', 'sante-soins': 'health', 'restaurants-gastronomie': 'utensils', 'administrations-services-publics': 'building',
  'mosquees-priere': 'mosque', 'transports-mobilite': 'car', 'commerces-achats': 'tag', 'hebergement-sejours': 'home', 'logement-immobilier': 'key',
  'bien-etre-sport': 'heart', 'culture-nature-loisirs': 'pin', 'maison-travaux': 'wrench', 'droit-finance-conseil': 'briefcase',
}
const TONES = ['#16a34a', '#2563eb', '#ea580c', '#7c3aed', '#db2777', '#0891b2', '#ca8a04', '#dc2626', '#0d9488', '#4f46e5']
/** Le reste non classé d’une rubrique se lit « Autres … » à côté des niveaux précis. */
const LABEL: Record<string, string> = { Écoles: 'Autres écoles', Administrations: 'Autres administrations', 'Services automobiles': 'Garages et entretien' }
/** Une catégorie rangée dans une autre rubrique mais attendue ici aussi (décision de Rad, 2026-11-15). */
const ALSO: Record<string, [sector: string, category: string][]> = { 'education-formation': [['mosquees-priere', 'Écoles coraniques']] }
const CITIES: [code: number, name: string][] = [[16, 'Alger'], [31, 'Oran'], [25, 'Constantine']]

/**
 * Catégories d’une rubrique en pastilles, comme les annonces et les services (24 déc. 2026) : une ligne à glisser au téléphone.
 * La catégorie ouverte est allumée ; « Tout » revient à la rubrique.
 */
export function CategoryTiles({ sector, categories, active, wilaya, counts, lang = 'fr' }: { lang?: Lang; sector: string; categories: string[]; active?: string; wilaya?: number | null; counts?: Record<string, number> }) {
  // Une pastille ne mène jamais à une catégorie vide (la catégorie ouverte reste affichée).
  const filled = (c: string) => !counts || c === active || (counts[c] ?? 0) > 0
  const tiles: [sector: string, category: string][] = [...categories.filter(filled).map((c): [string, string] => [sector, c]), ...(ALSO[sector] ?? []).filter(([, c]) => filled(c))]
  return (
    <nav className="activity-chips" aria-label={{ fr: 'Catégories', en: 'Categories', ar: 'الفئات' }[lang]}>
      {active && (
        <Link className="chip chip-plain" href={`/annuaire/${sector}`}>
          {{ fr: 'Tout', en: 'All', ar: 'الكل' }[lang]}
        </Link>
      )}
      {tiles.map(([s, c]) => {
        const on = s === sector && c === active
        return (
          <Link key={`${s}-${c}`} className={`chip ${on ? '' : 'chip-plain'}`} href={categoryPath(s, c, s === sector ? wilaya : null)} aria-current={on ? 'page' : undefined}>
            <IconLabel label={lang === 'fr' ? (LABEL[c] ?? c) : categoryLabel(c, lang)} icon={ICON[c] ?? SECTOR_ICON[s] ?? 'pin'} />
          </Link>
        )
      })}
    </nav>
  )
}

/** Rubriques de l’annuaire en tuiles photo (page /annuaire), dans le style de l’accueil. */
export function SectorTiles({ sectors, lang = 'fr' }: { lang?: Lang; sectors: { slug: string; title: string }[] }) {
  return (
    <PhotoTiles
      row
      label={{ fr: 'Rubriques', en: 'Sections', ar: 'الأقسام' }[lang]}
      items={sectors.map((s) => ({ href: `/annuaire/${s.slug}`, title: sectorTitle(s.title, lang), photo: PHOTOS[headPhoto(s.slug)].src, icon: SECTOR_ICON[s.slug] ?? 'pin' }))}
    />
  )
}

/** Catégories d’une rubrique en tuiles photo ; sans photo propre à la catégorie, dégradé de sa couleur et pictogramme. */
export function CategoryPhotoTiles({ sector, categories, counts, lang = 'fr' }: { lang?: Lang; sector: string; categories: string[]; counts?: Record<string, number> }) {
  const tiles: [string, string][] = [...categories.map((c): [string, string] => [sector, c]), ...(ALSO[sector] ?? [])]
  return (
    <PhotoTiles
      row
      label={{ fr: 'Catégories', en: 'Categories', ar: 'الفئات' }[lang]}
      items={tiles
        .filter(([, c]) => !counts || (counts[c] ?? 0) > 0)
        .map(([s, c]) => {
          const own = categoryHeadPhoto(c)
          return { href: categoryPath(s, c), title: lang === 'fr' ? (LABEL[c] ?? c) : categoryLabel(c, lang), photo: own ? PHOTOS[own].src : null, icon: ICON[c] ?? SECTOR_ICON[s] ?? 'pin' }
        })}
    />
  )
}

/** Sous la liste : la même catégorie dans les grandes villes (référencement et accès direct). */
export function CityLinks({ sector, active, wilaya, lang = 'fr' }: { lang?: Lang; sector: string; active: string; wilaya?: number | null }) {
  return (
    <nav className="list-foot" aria-label={{ fr: 'Villes', en: 'Cities', ar: 'المدن' }[lang]}>
      {CITIES.filter(([code]) => code !== wilaya).map(([code, name]) => (
        <Link key={code} href={categoryPath(sector, active, code)}>
          {lang === 'fr' ? (LABEL[active] ?? active) : categoryLabel(active, lang)} · {name} ›
        </Link>
      ))}
      {wilaya != null && <Link href={categoryPath(sector, active)}>{{ fr: 'Toute l’Algérie', en: 'All Algeria', ar: 'كل الجزائر' }[lang]} ›</Link>}
    </nav>
  )
}

/**
 * Catégories hors annuaire (guides, rubriques) : puces du modèle de l’accueil — pastille ronde en couleur,
 * contour fin, aucun fond derrière le mot (maquette validée par Rad, 2026-11-16). Sur mobile, trois rangées qui défilent.
 */
/** 1 564 : espace fine insécable, sans dépendre des données de langue du serveur. */
const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f')

export function CategoryGrid({ items, all }: { items: { sector: string; category: string; n?: number }[]; all?: { href: string; n?: number } }) {
  const tx = serverTx()
  return (
    <nav className="cat-chips" aria-label={tx('Catégories')}>
      {items.map(({ sector, category, n }, i) => (
        <Link key={`${sector}-${category}`} className="cat-chip" href={categoryPath(sector, category)} style={{ ['--rc' as string]: TONES[i % TONES.length] }}>
          <span className="cat-chip-ico" aria-hidden="true">
            <Icon name={ICON[category] ?? SECTOR_ICON[sector] ?? 'pin'} />
          </span>
          {pageLang() === 'fr' ? (LABEL[category] ?? category) : categoryLabel(category, pageLang())}
          {n != null && <small>{thousands(n)}</small>}
        </Link>
      ))}
      {all && (
        <Link className="cat-chip is-all" href={all.href} style={{ ['--rc' as string]: '#006b3c' }}>
          <span className="cat-chip-ico" aria-hidden="true">
            <Icon name="arrow" />
          </span>
          {tx('Tout voir')}
          {all.n != null && <small>{thousands(all.n)}</small>}
        </Link>
      )}
    </nav>
  )
}
