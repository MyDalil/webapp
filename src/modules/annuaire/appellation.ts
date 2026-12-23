import { splitPlaceName } from '@/platform/referentiel/accents'

/**
 * Une seule façon d’écrire les noms dans les listes (exemple A, choix de Rad, 23 déc. 2026) : le type d’abord, toujours le
 * même, puis le nom propre. « Deramchi Dental Clinic » et « Cabinet de Dentisterie Esthétique Dr Barkat » deviennent
 * « Clinique dentaire Deramchi » et « Cabinet dentaire Dr Barkat ». Rien n’est inventé : les mots viennent du nom et de
 * la catégorie ; la fiche garde le nom de l’enseigne tel quel.
 */
const SINGULAR: Record<string, string> = {
  Médecins: 'Médecin', Dentistes: 'Dentiste', Cliniques: 'Clinique', Hôpitaux: 'Hôpital', Laboratoires: 'Laboratoire', Pharmacies: 'Pharmacie', Vétérinaires: 'Vétérinaire',
  Restaurants: 'Restaurant', 'Restaurants familiaux': 'Restaurant familial', Cafés: 'Café', 'Salons de thé': 'Salon de thé', Pâtisseries: 'Pâtisserie', Glaciers: 'Glacier', Traiteurs: 'Traiteur',
  Crèches: 'Crèche', 'Écoles primaires': 'École primaire', Collèges: 'Collège', Lycées: 'Lycée', Universités: 'Université', 'Écoles de langues': 'École de langues', 'Auto-écoles': 'Auto-école', Écoles: 'École',
  Spas: 'Spa', Hammams: 'Hammam', 'Soins esthétiques': 'Beauté et coiffure', 'Salles de sport': 'Salle de sport', 'Clubs sportifs': 'Club sportif', 'Installations sportives': 'Équipement sportif',
  'Agences immobilières': 'Agence immobilière', Hôtels: 'Hôtel', Résidences: 'Résidence', 'Maisons d’hôtes': 'Maison d’hôtes', 'Agences de voyages': 'Agence de voyages',
  Musées: 'Musée', 'Monuments et sites historiques': 'Site historique', 'Sites archéologiques': 'Site archéologique', Bibliothèques: 'Bibliothèque', Parcs: 'Parc', Plages: 'Plage', Jardins: 'Jardin',
  Mosquées: 'Mosquée', 'Salles de prière': 'Salle de prière', 'Écoles coraniques': 'École coranique', Librairies: 'Librairie',
  Transporteurs: 'Transporteur', 'Stations-service': 'Station-service', 'Gares et stations': 'Gare ou station', Architectes: 'Architecte', Artisans: 'Artisan',
  Avocats: 'Avocat', Notaires: 'Notaire', Comptables: 'Comptable', Banques: 'Banque', Tribunaux: 'Tribunal', Ministères: 'Ministère', Ambassades: 'Ambassade', Consulats: 'Consulat', 'Bureaux de poste': 'Bureau de poste', 'Offices du tourisme': 'Office du tourisme',
}
const flat = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

const SPECIALTY: [RegExp, string][] = [
  [/pediatr/, 'Pédiatre'], [/ophtalm|oculist/, 'Ophtalmologue'], [/cardiolog/, 'Cardiologue'], [/gyneco|obstetr/, 'Gynécologue'], [/dermato/, 'Dermatologue'], [/\borl\b|oto.?rhino/, 'ORL'],
  [/neurochir/, 'Neurochirurgien'], [/neurolog/, 'Neurologue'], [/psychiatr/, 'Psychiatre'], [/psycholog/, 'Psychologue'], [/urolog/, 'Urologue'], [/orthoped|traumato/, 'Orthopédiste'],
  [/gastro/, 'Gastro-entérologue'], [/pneumo/, 'Pneumologue'], [/rhumato/, 'Rhumatologue'], [/endocrino|diabeto/, 'Endocrinologue'], [/nephro/, 'Néphrologue'], [/radiolog|imagerie/, 'Radiologue'],
  [/kinesi|physioth|reeducation/, 'Kinésithérapeute'], [/interniste|medecine interne/, 'Médecin interniste'], [/hematolog/, 'Hématologue'], [/allergolog/, 'Allergologue'], [/podolog/, 'Podologue'],
  [/orthophon/, 'Orthophoniste'], [/dietetic|nutrition/, 'Nutritionniste'], [/oncolog|cancerolog/, 'Oncologue'], [/generaliste/, 'Médecin généraliste'], [/chirurg/, 'Chirurgien'],
]

/** Métier au singulier, toujours sous le nom : « Dentiste », « Gynécologue », « Restaurant ». */
export function metierDe(category: string, name = ''): string {
  if (category === 'Médecins') return SPECIALTY.find(([re]) => re.test(flat(name)))?.[1] ?? 'Médecin'
  if (category === 'Pâtisseries' && /boulang|bakery|مخبز/.test(flat(name))) return 'Boulangerie'
  return SINGULAR[category] ?? category
}

const AR = /[\u0600-\u06ff]/
/** Noms qui ne sont pas un cabinet : gardés tels quels. */
const NOT_OFFICE = /\b(ordre|syndicat|association|comptoir|fourniture|materiel|equipement|laboratoire|labo|lab|prothes\w*|ecole|institut|faculte|hopital|chu|eph|ehs|epsp|polyclinique|service|services|centre de sante|salle de soins?|supply|depot|clinique medico)\b/
/** Mots du métier : retirés autour du nom propre. */
const WORDS =
  "cabinets? cliniques? clinics? centers? centres? dentaires? dentair dentaux dental dentals dentistes? dentists? dentisterie dentistry orthodental orthodontistes? orthodontie orthodontic odf implantologie implantologiste implantaire implants? implant parodontologie prothese stomatologie esthetiques? esthetic aesthetic orale? chirurgien chirurgiens chirurgienne chirurgie chirurgical chirurgicale medecins? medecine medical medicale medicaux specialises? specialisees? specialiste specialistes specialite generaliste generale omnipratique soins? sourire?? groupe group studio?? gynecologue gynecologues gynecologie gynecologique gynecologiste obstetricien obstetricienne obstetrique pediatres? pediatrie pediatrique cardiologues? cardiologie dermatologues? dermatologie dermatologique venerologue ophtalmologues? ophtalmologie ophtalmologiste ophtalmologique orl neurologues? neurologie neurochirurgien neurochirurgie psychiatres? psychiatrie psychologues? psychologie urologues? urologie orthopedistes? orthopedie orthopedique traumatologie traumatologue gastroenterologue gastroenterologie gastro enterologue hepatologue pneumologues? pneumologie pneumo phtisiologue phtisiologie rhumatologues? rhumatologie endocrinologues? endocrinologie diabetologue diabetologie nephrologues? nephrologie radiologues? radiologie imagerie interniste interne hematologue hematologie allergologue allergologie podologue podologie orthophoniste kinesitherapeutes? kinesitherapie physiotherapie reeducation fonctionnelle consultations? consultation coelioscopique viscerale infantile office care eurl sarl orthophonie orthophoniste hepatogastroenterologie echographie echo renale gynecologist cardiology gynecology urology neurology pediatrician pediatrics osteopathe osteopathie cariologue medico-chirurgical medico-chirurgicale medico-psychologique hepato-gastro chirurgien-dentiste chirurgiens-dentistes algiers cabinetdentaire dentalcare blanchiment laser"
    .split(' ')
    .filter((w) => !w.endsWith('??'))
const DROP = new RegExp(`^(?:${WORDS.join('|')})$`)
const SMALL = /^(?:de|du|des|d|l|et|en|a|au|aux|pour|by|chez|of|and|&|n|no|h24|24h|24|7j|7|و|ب|ل)$/
const ARTICLE = /^(?:la|le|les|the)$/
const ARABIC = /^(?:و?ال)?(?:عياده|عيادة|مصحه|مصحة|مركز|طبيب|طبيبه|طبيبة|اخصائي|أخصائي|اخصائيه|أخصائية|لطب|طب|جراحه|جراحة|وجراحه|وجراحة|زراعه|زراعة|وزراعة|تجميل|لتجميل|وتجميل|لجراحة|لجراحه|الاسنان|الأسنان|اسنان|أسنان|الفم|في|لزرع|زرع|تركيب|وتركيب|تقويم|وتقويم|تبييض|علاج|لعلاج|وعلاج|امراض|أمراض|لامراض|طبي|طبية|الطبية|مختص|مختصة|جراح|جراحي|عام|عامة|العام|الاطفال|الأطفال)$/
const DOCTOR = /^(?:dr|docteur|doctor|pr|professeur|prof|د|دكتور|الدكتور|دكتوره|دكتورة|الدكتوره|الدكتورة)$/

/** « BARKAT » et « barkat » → « Barkat » ; « El Amel », « F.Z » et les sigles courts restent. */
const cased = (w: string): string => {
  // « F.KRIKROU » → « F. Krikrou ».
  const initial = /^(\p{Lu}\.)(\p{L}{3,})$/u.exec(w)
  if (initial) return `${initial[1]} ${cased(initial[2])}`
  if (AR.test(w) || /\d/.test(w) || /[.&]/.test(w.slice(0, -1))) return w
  if (w.length > 3 && w === w.toUpperCase()) return w.split(/([-’'])/).map((x) => (x ? x[0] + x.slice(1).toLowerCase() : x)).join('')
  if (w === w.toLowerCase() && !/^(?:de|du|des|la|le|les|et|en|à|a|d|l|ep|eps|epse|epouse|épouse|née|nee)$/.test(w)) return w[0].toUpperCase() + w.slice(1)
  return w
}

/** Nom propre d’un cabinet ou d’une clinique, sans les mots du métier ; `dr` si le nom porte ce titre. */
function properName(name: string, towns: string[]): { brand: string; doctor: string | null } {
  const town = new Set(towns.flatMap((t) => flat(t).split(/[\s-]+/)).filter((t) => t.length > 3))
  const clean = name.replace(/\bdental-|-dental\b/gi, ' dental ').replace(/["“”«»()[\]|/\\,;:_*•·]+/g, ' ').replace(/(\p{L})\s*-\s+|\s+-\s*(?=\p{L})/gu, '$1 ').replace(/\b(dr|pr|d)\.(?=\S)/gi, '$1. ').replace(/(^|\s)د\.\s*/g, '$1د ').replace(/\s+/g, ' ').trim()
  const words = clean.split(' ').filter(Boolean)
  const bare = (w: string) => flat(w).replace(/^[^\p{L}\p{N}&]+|[^\p{L}\p{N}&]+$/gu, '').replace(/^(?:d|l)['’]/, '')
  const parts: { dr: boolean; w: string[] }[] = [{ dr: false, w: [] }]
  for (const w of words) {
    const b = bare(w)
    if (DOCTOR.test(b)) {
      parts.push({ dr: true, w: [] })
      continue
    }
    if (!b || DROP.test(b) || ARABIC.test(b)) {
      // Un mot du métier après le nom du médecin ferme ce nom (« Dr Barkat chirurgie esthétique »).
      if (parts.at(-1)!.dr && parts.at(-1)!.w.length) parts.push({ dr: false, w: [] })
      continue
    }
    parts.at(-1)!.w.push(w.replace(/[.,;:-]+$/, (m) => (/^\p{L}\.$/u.test(w) ? m : '')))
  }
  const trim = (l: string[]) => {
    const a = [...l]
    // « L. Katem » : une initiale n’est pas un mot de liaison.
    const small = (w: string) => !/^\p{L}\.$/u.test(w) && SMALL.test(bare(w))
    while (a.length && small(a[0])) a.shift()
    while (a.length && (small(a.at(-1)!) || ARTICLE.test(bare(a.at(-1)!)) || town.has(bare(a.at(-1)!)))) a.pop()
    return a.map(cased).join(' ').replace(/['’]s\b/g, '').replace(/(^|\s)(EPSE?|EP|Epse?|Ep|NÉE|NEE|Née|Nee)(?=\s)/g, (m) => m.toLowerCase())
  }
  const docs = parts.filter((p) => p.dr).map((p) => trim(p.w)).filter(Boolean)
  const name0 = trim(parts.filter((p) => !p.dr).flatMap((p) => p.w))
  // « Guermi Dental Center Dr Guermi Mohamed » : le nom n’est pas écrit deux fois.
  const brand = docs.some((d) => name0.split(' ').every((w) => flat(d).split(' ').includes(flat(w)))) ? '' : name0
  return { brand, doctor: docs.length ? docs.map((d) => `Dr ${d}`).join(' et ') : null }
}

/** Type écrit devant le nom quand il manque : la liste se lit d’un coup d’œil. */
const PREFIX: Record<string, [string, RegExp]> = {
  Pharmacies: ['Pharmacie', /pharmac|صيدل/],
  Mosquées: ['Mosquée', /mosqu|masjid|masdjid|mesdjid|djama|jamaa|مسجد|جامع|zaouia|زاوي|mausole|moussala|مصل/],
  Vétérinaires: ['Vétérinaire', /veto|veterin|بيطر/],
  Notaires: ['Notaire', /notair|notarial|موثق/],
  Hammams: ['Hammam', /hammam|حمام/],
  Pâtisseries: ['Pâtisserie', /patiss|boulang|bakery|sweet|cake|gateau|حلوي|مخبز|creper|glac/],
}

/** Nom affiché dans une liste, et métier au singulier. `towns` : ville et wilaya de la fiche, retirées en fin de nom. */
export function appellation(name: string, filed: string, towns: string[] = []): { titre: string; metier: string } {
  // Un cabinet dentaire rangé dans « Cliniques » ou « Médecins » reste un dentiste.
  const category = (filed === 'Cliniques' || filed === 'Médecins') && /\bdent(?:aire|al|iste|ist|isterie)\b|orthodont|اسنان/.test(flat(name).replace(/أ/g, 'ا')) ? 'Dentistes'
    : filed === 'Cliniques' && /^(?:cabinet|dr|docteur)\b/.test(flat(name)) ? 'Médecins' : filed
  const metier = metierDe(category, name)
  const shown = splitPlaceName(name).name
  const n = flat(shown)
  const same = { titre: shown, metier }
  if (category === 'Dentistes' || category === 'Médecins') {
    if (NOT_OFFICE.test(n) || /[^\p{L}](?:gmail|www)|http/u.test(n)) return same
    // Un nom écrit dans les deux écritures garde la partie latine.
    const latin = shown.replace(/[\u0600-\u06ff][\u0600-\u06ff\s.،ـ]*/g, ' ').trim()
    const source = /\p{Script=Latin}{3,}/u.test(latin) ? latin : shown
    const { brand, doctor } = properName(source, towns)
    const clinic = /clini|مصح|\bcent(?:er|re)\b/.test(n)
    const arabic = !/\p{Script=Latin}/u.test(source)
    // Médecins : catégorie où la source range aussi des opticiens ou des boutiques. Sans « Dr », cabinet, clinique ni
    // spécialité dans le nom, rien n’est ajouté. En arabe, seul un nom de médecin sûr est repris.
    if (category === 'Médecins' && !doctor && (arabic || !(/cabinet|clini|medecin|docteur/.test(n) || SPECIALTY.some(([re]) => re.test(n))))) return same
    if (arabic && (brand.split(' ').length > 2 || /(^|\s)و/.test(brand) || (doctor ?? '').split(' ').length > 5)) return same
    const type = category === 'Dentistes' ? (clinic ? 'Clinique dentaire' : 'Cabinet dentaire') : clinic ? 'Clinique' : 'Cabinet médical'
    const kept = doctor && (arabic || (category === 'Médecins' && !clinic)) ? '' : brand
    const own = [kept, doctor].filter(Boolean).join(' — ')
    return { titre: [type, own].filter(Boolean).join(' '), metier }
  }
  const p = PREFIX[category]
  if (p && !p[1].test(n) && !AR.test(shown) && !/\b(sarl|eurl|spa|medical|supply|lab)\b/.test(n)) return { titre: `${p[0]} ${shown}`, metier }
  return same
}

/** Tous les métiers au singulier que la règle peut écrire (traduits : `src/siteText.test.ts`). */
export const METIERS = [...new Set([...Object.values(SINGULAR), ...SPECIALTY.map(([, v]) => v), 'Boulangerie'])]
