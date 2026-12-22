import { pageLang, serverTx } from '@/platform/i18n/site'
import { categoryLabel, type Lang } from '@/platform/i18n'
import Link from '@/platform/ui/Link'
import { Icon } from '@/platform/ui/Icon'
import { categoryPath } from '@/platform/referentiel/slug'

/** Pictogramme d’une sous-catégorie ; sans entrée ici, celui de la rubrique. */
const ICON: Record<string, string> = {
  Crèches: 'baby', 'Écoles primaires': 'book', Collèges: 'books', Lycées: 'school', Universités: 'building', 'Formation professionnelle': 'wrench',
  'Écoles de langues': 'globe', Dentistes: 'tooth', 'Stations-service': 'drop', 'Lavage auto': 'brush', 'Pièces et accessoires auto': 'box', Tribunaux: 'shield',
  'Sécurité sociale': 'heart', 'Impôts et douanes': 'cash', 'Wilayas et daïras': 'building', 'Services municipaux': 'users', Ministères: 'globe', 'Auto-écoles': 'car', 'Écoles coraniques': 'mosque', Médecins: 'health', Pharmacies: 'box', Hôpitaux: 'building',
  Vétérinaires: 'paw', Restaurants: 'utensils', Cafés: 'cup', 'Salons de thé': 'cup', Hôtels: 'home', 'Salles de sport': 'dumbbell', Mosquées: 'mosque',
  'Bureaux de poste': 'mail', Ambassades: 'globe', Consulats: 'passport', Banques: 'cash', Librairies: 'books', Habillement: 'shirt', Plages: 'sun',
  Parcs: 'leaf', Jardins: 'leaf', 'Services automobiles': 'car', 'Location de véhicules': 'key', Déménagement: 'truck', Artisans: 'wrench',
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
 * En-tête de navigation d’une rubrique de l’annuaire : trois villes en raccourci, puis les sous-catégories en cases
 * (pictogramme en couleur + nom). Remplace le nombre brut d’adresses et la liste de toutes les wilayas.
 */
export function CategoryTiles({ sector, categories, active, wilaya, counts, lang = 'fr' }: { lang?: Lang; sector: string; categories: string[]; active?: string; wilaya?: number | null; counts?: Record<string, number> }) {
  // Une case ne mène jamais à une catégorie vide (la catégorie ouverte reste affichée).
  const filled = (c: string) => !counts || c === active || (counts[c] ?? 0) > 0
  const tiles: [sector: string, category: string][] = [...categories.filter(filled).map((c): [string, string] => [sector, c]), ...(ALSO[sector] ?? []).filter(([, c]) => filled(c))]
  return (
    <div className="cat-nav">
      <nav className="cat-cities" aria-label={{ fr: 'Villes', en: 'Cities', ar: 'المدن' }[lang]}>
        {CITIES.map(([code, name]) => (
          <Link key={code} className={`chip ${wilaya === code ? '' : 'chip-plain'}`} href={active ? categoryPath(sector, active, code) : `/annuaire/${sector}?wilaya=${code}`}>
            {name}
          </Link>
        ))}
        {wilaya != null && (
          <Link className="chip chip-plain" href={active ? categoryPath(sector, active) : `/annuaire/${sector}`}>
            {{ fr: 'Toute l’Algérie', en: 'All Algeria', ar: 'كل الجزائر' }[lang]}
          </Link>
        )}
      </nav>
      <nav className="cat-tiles" aria-label={{ fr: 'Catégories', en: 'Categories', ar: 'الفئات' }[lang]}>
        {tiles.map(([s, c], i) => (
          <Link key={`${s}-${c}`} className="cat-tile" href={categoryPath(s, c, s === sector ? wilaya : null)} aria-current={s === sector && c === active ? 'page' : undefined} style={{ ['--rc' as string]: TONES[i % TONES.length] }}>
            <span className="cat-tile-ico" aria-hidden="true">
              <Icon name={ICON[c] ?? SECTOR_ICON[s] ?? 'pin'} />
            </span>
            <span>{lang === 'fr' ? LABEL[c] ?? c : categoryLabel(c, lang)}</span>
          </Link>
        ))}
      </nav>
    </div>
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
