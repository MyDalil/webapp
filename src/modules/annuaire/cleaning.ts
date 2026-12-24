import { shortNumber } from '@/platform/phone'
import { cleanAddress } from './cleanAddress'

/** Nettoyage des fiches importées (22 déc. 2026, audit « peigne fin »). Fonctions pures : jamais d’information inventée. */

export type CommuneRef = { name: string; ar?: string | null; wilaya: number; lat?: number | null; lng?: number | null }

const latinKey = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '')
const arabicKey = (s: string) => s.trim().replace(/^(?:بلدية|دائرة|مدينة)\s+/, '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^ء-ي]/g, '')
const isArabic = (s: string) => /[ء-ي]/.test(s)
const km = (aLat: number, aLng: number, bLat: number, bLng: number) => 111.32 * Math.hypot(aLat - bLat, Math.cos((aLat * Math.PI) / 180) * (aLng - bLng))

/** Localités du Sud que la source écrit en arabe et que la liste des communes ne relie pas (nouvelles wilayas, camps). */
const REMOTE: Record<string, string> = {
  'برج باجي مختار': 'Bordj Badji Mokhtar',
  'تيمياوين': 'Timiaouine',
  'تين ظواتين': 'Tin Zaouatine',
  'سيلت': 'Silet',
  'عين صالح': 'In Salah',
  'عين غار': 'In Ghar',
  'مخيم أوسرد': 'Camp d’Aousserd',
  'مخيم السمارة': 'Camp de Smara',
}

/** Ce qui n’est pas un nom de ville : code de wilaya, « wilaya de … », adresse ou cité à la place de la ville. */
const notACity = (s: string) => /^\d+$/.test(s) || /^wilaya\b/i.test(s) || /^\d+\s/.test(s) || /\d{3,}/.test(s)

/**
 * Nom de ville à afficher : une seule écriture par commune (« ABADLA » et « Abadla » → « Abadla », « القبة » → « Kouba »).
 * 1. commune de la même wilaya, retrouvée par son nom latin ou arabe ; 2. même ville déjà bien écrite ailleurs ;
 * 3. nom arabe ou valeur qui n’est pas une ville : commune la plus proche (même règle que l’import) ;
 * 4. nom tout en majuscules : casse normale. Sinon : inchangé.
 */
export function cityName(raw: string, wilaya: number, at: { lat?: number | null; lng?: number | null }, communes: CommuneRef[], known: Map<string, string>): string {
  const city = raw.replace(/\s+/g, ' ').trim()
  const local = communes.filter((c) => c.wilaya === wilaya)
  const find = (s: string) => (isArabic(s) ? local.find((c) => c.ar && arabicKey(c.ar) === arabicKey(s)) : local.find((c) => latinKey(c.name) === latinKey(s)))?.name
  const shouting = city === city.toUpperCase() && /[A-Z]{2}/.test(city)
  const odd = isArabic(city) || notACity(city) || city.includes(',')
  const remote = REMOTE[city]
  if (remote) return remote
  if (!shouting && !odd) return known.get(`${wilaya}|${latinKey(city)}`) ?? city
  const parts = city.split(/[,;]|\s-\s/).map((p) => p.trim()).filter(Boolean)
  for (const p of parts) {
    const hit = notACity(p) ? undefined : (find(p) ?? (isArabic(p) ? undefined : known.get(`${wilaya}|${latinKey(p)}`)))
    if (hit) return hit
  }
  if (odd && at.lat != null && at.lng != null) {
    let best: { name: string; d: number } | null = null
    for (const c of local) {
      if (c.lat == null || c.lng == null) continue
      const d = km(at.lat, at.lng, c.lat, c.lng)
      if (!best || d < best.d) best = { name: c.name, d }
    }
    if (best && best.d <= 25) return best.name
  }
  return shouting ? titleCity(city) : city
}

/** « AIN EL HADJAR » → « Ain El Hadjar » (aucun accent inventé). */
const titleCity = (s: string) => s.toLowerCase().replace(/(^|[\s'’-])([a-zà-ÿ])/g, (_m, a: string, b: string) => a + b.toUpperCase())

/** Écritures déjà propres, par wilaya : la plus fréquente gagne (« 16|kouba » → « Kouba »). */
export function knownCities(rows: { city: string | null; wilaya: string | number | null }[]): Map<string, string> {
  const count = new Map<string, Map<string, number>>()
  for (const r of rows) {
    const c = r.city?.trim()
    if (!c || c === c.toUpperCase() || isArabic(c) || notACity(c) || c.includes(',')) continue
    const k = `${Number(r.wilaya)}|${latinKey(c)}`
    const m = count.get(k) ?? new Map<string, number>()
    m.set(c, (m.get(c) ?? 0) + 1)
    count.set(k, m)
  }
  return new Map([...count].map(([k, m]) => [k, [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0]]))
}

/** Adresse importée avec des « \n » écrits en toutes lettres, un lien Google Maps ou des signes illisibles. */
export function plainAddress(address: string | null | undefined, ...names: (string | null | undefined)[]): string | null {
  if (!address) return null
  if (!/\\n|\n|�|https?:\/\/|<<|>>/.test(address)) return address
  const parts = address
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/�|<<|>>/g, ' ')
    .split(/(?:\\n|\n)+/)
    .map((p) => p.replace(/\s+/g, ' ').replace(/^[\s,،;.–—-]+|[\s,،;–—-]+$/g, '').replace(/\.$/, '').trim())
    .filter(Boolean)
  return cleanAddress([...new Set(parts)].join(', '), ...names)
}

/** Site web : null s’il n’a pas d’adresse valable ; lien de suivi Google (« google.com/url?…url=… ») → site visé. */
export function plainWebsite(site: string | null | undefined): string | null {
  const s = site?.trim()
  if (!s) return null
  const fixed = s.replace(/^https?:\/\/(?=https?:\/\/)/i, '')
  let u: URL
  try {
    u = new URL(/^https?:\/\//i.test(fixed) ? fixed : `https://${fixed}`)
  } catch {
    return null
  }
  if (/^(www\.)?google\.[a-z.]+$/.test(u.hostname) && u.pathname === '/url') return plainWebsite(u.searchParams.get('url') ?? u.searchParams.get('q'))
  // Un domaine latin avec un point et une extension connue des navigateurs (au moins deux lettres) ; ni « Zaza.B.F », ni « batna.2 ».
  if (/\s/.test(fixed) || !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(u.hostname)) return null
  // Accueil de Google ou de Gmail : ce n’est pas le site du lieu.
  if (/^(www\.)?(google|gmail)\.[a-z.]+$/.test(u.hostname) && u.pathname === '/' && !u.search) return null
  return fixed
}

/** Nom importé : note de source étrangère retirée (« (källa i Algeriet, Batna) »), « \n », émojis et numéro en trop. */
export function plainName(name: string): string {
  const n = name
    .replace(/\s*\([^()]*\bi Algeriet\b[^()]*\)/g, '')
    .replace(/\\n|\n/g, ' ')
    .replace(/(?![©®™])[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replace(/[\s,;/–-]*(?:t[ée]l\.?\s*)?0[5-7](?:[\s./]*\d){8}(?:[\s/]*0[5-7](?:[\s./]*\d){8})*\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
  return n.length >= 2 ? n : name
}

/** Exploitants que la source écrit en arabe : leur nom officiel en français. */
const OPERATORS: Record<string, string> = {
  'نفطال': 'Naftal',
  'الشركة الوطنية للنقل بالسكك الحديدية': 'la SNTF',
  'المديرية العامة للأمن الوطني': 'la Sûreté nationale (DGSN)',
  'الدرك الوطني الجزائري': 'la Gendarmerie nationale',
  'الحماية المدنية الجزائرية': 'la Protection civile',
  'مؤسسة تسيير مصالح مطارات الجزائر': 'l’EGSA Alger',
  'مؤسسة تسيير مصالح مطارات وهران': 'l’EGSA Oran',
  'بريد الجزائر': 'Algérie Poste',
  'Algérie Poste بريد الجزائر': 'Algérie Poste',
  'اتصالات الجزائر': 'Algérie Télécom',
  'بنك الفلاحة والتنمية الريفية': 'la BADR',
  'بنك التنمية المحلية': 'la BDL',
  'بنك الجزائر الخارجي': 'la BEA',
  'بنك الجزائر': 'la Banque d’Algérie',
  'بنك البركة الجزائري': 'la Banque Al Baraka',
  'بنك الخليج الجزائر': 'Gulf Bank Algeria (AGB)',
  'بي إن بي باريبا': 'BNP Paribas',
  'سوسيتيه جنرال': 'Société Générale',
  'مؤسسة النقل الحضري وشبه الحضري لمدينة الجزائر': 'l’ETUSA',
  'شركة استغلال الترامواي': 'la SETRAM',
  'سوقرال': 'la SOGRAL',
  'الصندوق الوطني للضمان الاجتماعي لغير الأجراء': 'la CASNOS',
  'الصندوق الوطني للتأمينات الاجتماعية للعمال الأجراء': 'la CNAS',
  'الصندوق الوطني للتقاعد': 'la CNR',
  'الشركة الوطنية للكهرباء والغاز': 'Sonelgaz',
  'الخطوط الجوية الجزائرية': 'Air Algérie',
  'وزارة التربية الوطنية': 'le ministère de l’Éducation nationale',
  'وزارة الصحة': 'le ministère de la Santé',
}

/** Phrase d’introduction : nouvelle ville, et « dans la wilaya d’Alger » plutôt que « de Alger ». */
export function plainIntro(intro: string, oldCity: string, newCity: string): string {
  const moved = oldCity !== newCity ? intro.replaceAll(` à ${oldCity}`, ` à ${newCity}`) : intro
  // Ville restée en arabe dans la phrase alors que la fiche l’écrit en lettres latines : même nom que la fiche.
  const latin = isArabic(newCity) ? moved : moved.replace(/ à (?=[^(,.]*[ء-ي])[^(,.]+?(?= \(wilaya|, dans la wilaya)/, ` à ${newCity}`)
  // Exploitant en arabe dans une phrase française : nom officiel en français s’il est connu, sinon la phrase est retirée.
  const operator = latin.replace(/ ?Géré par ([^.]*[ء-ي][^.]*)\./g, (_m, who: string) => (OPERATORS[who.trim()] ? ` Géré par ${OPERATORS[who.trim()]}.` : ''))
  return operator.replace(/\bwilaya de (?=[AEIOUYÀÂÉÈÊÎÔÛ])/g, 'wilaya d’')
}

/** Un laboratoire, un centre d’imagerie ou d’esthétique reste où il est, même avec un nom de médecin. */
const STAYS_LAB = /\blab|lab\b|\blam\b|analys|imag|radio|patholog|biolog|scan|\birm\b|diagnos|\bci[mn]|\bcdm|مخبر|مختبر|تحاليل|اشعة|الأشعة|التصوير|esth[ée]t|aesthet|تجميل|centre|center|h[oô]pital|الحجامة/i

export type Reclass = { sector: string; category: string; intro: string }
const RULES: { from: string[]; test: RegExp; not?: RegExp; to: Reclass }[] = [
  { from: ['Formation professionnelle'], test: /\bauto[\s-]*[ée]cole/i, to: { sector: 'education-formation', category: 'Auto-écoles', intro: 'Auto-école' } },
  { from: ['Laboratoires', 'Hôpitaux'], test: /dentist|dentaire|\bdental\b|orthodont|diamodental/i, not: /\blab(o|oratoire)?s?\b|m[ée]dical et dentaire/i, to: { sector: 'sante-soins', category: 'Dentistes', intro: 'Cabinet médical' } },
  { from: ['Hôpitaux'], test: /^cabinet m[ée]dical/i, to: { sector: 'sante-soins', category: 'Médecins', intro: 'Cabinet médical' } },
  {
    from: ['Laboratoires'],
    test: /gyn[ée]colog|p[ée]diatr|cardiolog|ophtalm|dermatolog|urolog|neurolog|neurochirurg|^cabinet\b|cabinet (de |m[ée]dical|du )|m[ée]decin\b|chirurgi/i,
    not: /\blab(o|oratoire)?s?\b|analys|clinique m[ée]dico/i,
    to: { sector: 'sante-soins', category: 'Médecins', intro: 'Cabinet médical' },
  },
  // Laboratoires (24 déc. 2026, demande de Rad) : spécialité, cabinet ou clinique écrits dans le nom. « Dr X » seul ne prouve rien : inchangé.
  { from: ['Laboratoires'], test: /parodont|[اأ]سنان/i, not: STAYS_LAB, to: { sector: 'sante-soins', category: 'Dentistes', intro: 'Cabinet dentaire' } },
  { from: ['Laboratoires'], test: /^(poly)?clinique\b|^clinic\b|\bclinic$/i, not: STAYS_LAB, to: { sector: 'sante-soins', category: 'Cliniques', intro: 'Clinique' } },
  {
    from: ['Laboratoires'],
    test: /psychi?atr|psychaitre|endocrin|gastro|\borl\b|pneumolog|rh?h?eumatolog|n[ée]phrolog|orthop[ée]d|angiolog|infectiolog|h[ée]matolog|allergolog|general medicine|عيادة (الدكتور|الطبيب)|[اأ]خصائي|مختص|متخصص|(طب|لأمراض|أمراض|جراحة) ال|الأمراض|طب داخلي|للطب|الطب العام/i,
    not: STAYS_LAB,
    to: { sector: 'sante-soins', category: 'Médecins', intro: 'Cabinet médical' },
  },
  { from: ['Artisans', 'Formation professionnelle'], test: /^cr[eè]che/i, not: /[ée]cole/i, to: { sector: 'education-formation', category: 'Crèches', intro: 'Crèche ou jardin d’enfants' } },
  { from: ['Cafés', 'Spas', 'Banques', 'Hôtels', 'Alimentation', 'Soins esthétiques'], test: /^pharmacie\b/i, to: { sector: 'sante-soins', category: 'Pharmacies', intro: 'Pharmacie' } },
  { from: ['Administrations', 'Écoles', 'Parcs', 'Agences immobilières'], test: /^(mosqu[ée]e|مسجد)\s/i, to: { sector: 'mosquees-priere', category: 'Mosquées', intro: 'Mosquée' } },
  { from: ['Formation professionnelle', 'Universités'], test: /^lyc[ée]e\b/i, to: { sector: 'education-formation', category: 'Lycées', intro: 'École' } },
  { from: ['Administrations'], test: /^cabinet v[ée]t[ée]rinaire/i, to: { sector: 'sante-soins', category: 'Vétérinaires', intro: 'Cabinet vétérinaire' } },
  { from: ['Administrations', 'Restaurants', 'Cafés'], test: /\bvoyages?\b|\btravel\b/i, not: /restaurant|pizz|caf[ée]/i, to: { sector: 'hebergement-sejours', category: 'Agences de voyages', intro: 'Agence de voyages' } },
  { from: ['Avocats', 'Agences immobilières'], test: /^notaire\b/i, to: { sector: 'droit-finance-conseil', category: 'Notaires', intro: 'Étude notariale' } },
  { from: ['Administrations'], test: /agence immobili[èe]re/i, to: { sector: 'logement-immobilier', category: 'Agences immobilières', intro: 'Agence immobilière' } },
  { from: ['Alimentation'], test: /^plomberie/i, to: { sector: 'maison-travaux', category: 'Artisans', intro: 'Artisan' } },
]

/** Métier écrit dans le nom, rangé ailleurs par la source (« Gynécologue Dr X » en Laboratoires) : bonne catégorie, sinon null. */
export function reclassify(name: string, category: string): Reclass | null {
  return RULES.find((r) => r.from.includes(category) && r.test.test(name) && !r.not?.test(name))?.to ?? null
}

export const plainPhone = (phone: string | null | undefined) => (phone ? shortNumber(phone) : null)
