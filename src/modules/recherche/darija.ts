import { placeWords } from '@/platform/referentiel/placeNames'
import { detectPlace } from './place'

/**
 * Recherche en darija et en arabe (23 déc. 2026, demande de Rad) : « وين كاين طبيب السنان في وهران », « win nelga plombi f stif ».
 * Les métiers et services usuels sont ramenés au mot français de l’index ; gratuit, sans IA. Un mot inconnu n’est jamais deviné.
 * Ajouter un mot : une écriture par entrée, en arabe et en lettres latines (3 = ع, 7 = ح, 9 = ق).
 */
const mots = (s: string) => s.split('|').map((x) => x.trim())
/** Mots de darija ou emprunts : jamais le nom d’un lieu, traduits même suivis d’un nom. */
const DARIJA: Record<string, string[]> = {
  Hôpital: mots('سبيطار|السبيطار|صبيطار|sbitar|sbitare|spitar'),
  Dentiste: mots('دنتيست|طبيب سنان|طبيب السنان|طبيب السنين|طبيب سنين|tbib snan|tbib senin|tbib snin|tbib sninn|طبيبة سنان'),
  Ophtalmologue: mots('طبيب العينين|طبيب عينين|طبيبة العينين|tbib 3inin|tbib l3inin|tbib el 3inin|tbib 3aynin|tbib 3youn|أوفتالمو'),
  Pédiatre: mots('طبيب الدراري|طبيب دراري|طبيب الصغار|طبيب البيبي|tbib drari|tbib sghar|بيدياتر'),
  Cardiologue: mots('طبيب القلب|tbib lgalb|tbib galb|tbib 9alb|كارديولوغ'),
  Gynécologue: mots('طبيب نسا|طبيبة نسا|tbib nsa|tbiba nsa|جينيكولوغ'),
  Médecin: mots('tbib|tbiba|toubib|طبيبه عامه'),
  Pharmacie: mots('فرماسي|فارماسي|فرماسيان|فارماسيان|لافارماسي|farmassi|farmasyan|farmacien|farmasi'),
  Plomberie: mots('بلومبي|بلومبيي|البلومبي|plombi|blombi|بلومبري'),
  Électricité: mots('تريسيان|التريسيان|تريسيتي|trisyan|trisian|trisiti|الكتريسيان'),
  Peinture: mots('بانتور|بنتور|باتيمون بانتور|bantour'),
  'Services automobiles': mots('ميكانيسيان|الميكانيسيان|ميكانيك|mikanisyan|mikanicien|طوليي|tolier'),
  'Lavage auto': mots('لافاج|lavaj'),
  'Location de véhicules': mots('كرا طوموبيل|كرا لوطو|كراء طوموبيل|kra tomobil|kra loto|kra tonobil|كرا سيارة'),
  'Location d’appartement': mots('كرا دار|كراء دار|كرا برطمة|كرا برطمان|kra dar|kra bertma|kra bartma|kra appartement|نكري دار|nekri dar|nkri dar'),
  Déménagement: mots('ديميناجمون|رحيل|الرحيل|r7il|rhil'),
  Climatisation: mots('كليماتيزور|كليم|klimatizor|klima'),
  'Ménage régulier': mots('فام دو ميناج|فام دميناج|مرا تنقي|fam de minaj'),
  'Baby-sitting': mots('نونو|nounou|عساسة دراري'),
  Crèches: mots('لاكراش|كراش|lakrach'),
  'Auto-écoles': mots('ليكول تاع سياقة|بيرمي|البيرمي|birmi|lpermi'),
  'Salles de sport': mots('لاسال|لاصال|lasal|لاسال دو سبور'),
  Restaurants: mots('ريسطو|ريسطورون|resto'),
  'Bureaux de poste': mots('لابوسط|لابوست|البوسطة|بوسطة|laposta|la bosta'),
  'Passeport biométrique': mots('باسبور|الباسبور|باسبورت|الباسبورت|paspor|basbor|lpasspor|نجدد الباسبور|تجديد الباسبور|njaded lpasspor'),
  'Carte nationale d’identité': mots('لاكارط|لاكارط ناسيونال|لاكارت ناسيونال|كارط ناسيونال|lakart|lakart nasyonal|carte nasyonal'),
  'Permis de conduire': mots('بيرمي كوندوير|رخصة السوقان'),
}
/** Arabe courant : sert aussi dans les vrais noms (« مسجد النور »). Traduit seulement si le reste de la phrase est un lieu. */
const ARABE: Record<string, string[]> = {
  Mosquée: mots('مسجد|المسجد|جامع|الجامع|مساجد|jame3|djama3'),
  Pharmacie: mots('صيدلية|الصيدلية|صيدليات|صيدلي'),
  Hôpital: mots('مستشفى|المستشفى|مستشفيات'),
  Clinique: mots('عيادة|مصحة|كلينيك|klinik'),
  Médecin: mots('طبيب|الطبيب|طبيبة|طبيب عام|أطباء'),
  Dentiste: mots('طبيب أسنان|طبيب الأسنان|طبيبة أسنان'),
  Ophtalmologue: mots('طبيب عيون|طبيب العيون|طبيبة عيون'),
  Pédiatre: mots('طبيب أطفال|طبيب الأطفال|طبيبة أطفال'),
  Cardiologue: mots('طبيب قلب|أمراض القلب'),
  Gynécologue: mots('طبيب نساء|طبيبة نساء|طبيب النساء|أمراض النساء'),
  Dermatologue: mots('طبيب جلد|طبيب الجلد|أمراض الجلد|أمراض جلدية'),
  Laboratoires: mots('مخبر|مخبر تحاليل|تحاليل|t7alil|tahalil'),
  Vétérinaires: mots('بيطري|طبيب بيطري|بياطرة'),
  Plomberie: mots('سباك|سبّاك'),
  Électricité: mots('كهربائي|كهربا|كهرباء'),
  Peinture: mots('دهان|صباغ|صباغة'),
  Serrurerie: mots('حداد أقفال|صانع أقفال'),
  Avocats: mots('محامي|المحامي|محامية|mohami|mou7ami'),
  Notaires: mots('موثق|الموثق|mouwathi9'),
  Restaurants: mots('مطعم|المطعم|مطاعم|mat3am'),
  Cafés: mots('مقهى|قهوة|9ahwa'),
  Hôtels: mots('فندق|فنادق|نزل|أوتيل|otil'),
  Hammams: mots('حمام|الحمام|7ammam'),
  'Écoles coraniques': mots('مدرسة قرآنية|مدرسة قرانية'),
  Banques: mots('بنك|البنك|banka'),
  Déménagement: mots('نقل الأثاث|ترحيل'),
  'Passeport biométrique': mots('جواز السفر|جواز سفر|تجديد جواز السفر'),
  'Carte nationale d’identité': mots('بطاقة التعريف|بطاقة التعريف الوطنية|بطاقة وطنية'),
  'Permis de conduire': mots('رخصة السياقة|رخصة سياقة'),
  'Acte de naissance': mots('شهادة الميلاد|شهادة ميلاد'),
}
const forme = (s: string) => placeWords(s).join(' ')
const table = (t: Record<string, string[]>, arabe: boolean) => Object.entries(t).flatMap(([fr, l]) => l.map((x) => [forme(x), { fr, arabe }] as const))
const TERMES = new Map([...table(ARABE, true), ...table(DARIJA, false)])

/** Mots de liaison (« où », « je cherche », « un bon », « près de ») : sans effet sur la recherche. */
const LIAISON = new Set(
  mots('وين|فين|كاين|كاينه|كاش|راه|راهي|راني|نلقي|نلقا|نحوس|نحوسو|حوس|لقيت|حاب|حابه|حبيت|بغيت|لازمني|نستحق|خصني|علي|عن|علا|في|من|تاع|تع|نتاع|متاع|واحد|واحده|شي|مليح|مليحه|قريب|قريبه|ليا|لي|هنا|رخيص|درك|دروك|اليوم|كيفاش|ندير|دير|نخرج|نجدد|ابحث|اريد|اين|يوجد|احسن|مناوبه').map(forme)
)
const LIAISON_LATIN = new Set(mots('win|wine|ween|kayen|kayn|kach|rani|rah|nelga|nelka|nel9a|nl9a|nhawes|nhawas|n7awes|n7awas|7ab|hebit|habit|7abit|bghit|lazemni|lazmni|nes7a9|3la|3an|fi|ta3|nta3|wahed|wa7ed|chi|mlih|mli7|mliha|9rib|qrib|grib|hna|lia|kifach|kifah|ndir|nkhrej|njaded'))
const DECOUPE = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean)

/**
 * Demande en français pour l’index, ou null si la phrase n’est ni en darija ni en arabe reconnu (la recherche reste alors telle quelle).
 */
export function enFrancais(q: string): string | null {
  // Chaque mot est mis en forme séparément : `placeWords` s’arrête à huit mots et ignore les lettres seules.
  const w = DECOUPE(q).slice(0, 24).map((x) => forme(x) || x.toLowerCase())
  const termes: string[] = []
  const reste: string[] = []
  let arabe = true
  let liaisons = 0
  for (let i = 0; i < w.length; ) {
    let pris = 0
    for (let n = Math.min(4, w.length - i); n >= 1 && !pris; n--) {
      const brut = w.slice(i, i + n).join(' ')
      // Lettres collées : « فالسبيطار » (à l’hôpital), « للطبيب » (chez le médecin).
      const hit = [brut, brut.replace(/^(?:[فبلو]ال|لل|ال)/, ''), brut.replace(/^[فبلو]/, '')].map((x) => TERMES.get(x)).find(Boolean)
      if (!hit) continue
      termes.push(hit.fr)
      if (!hit.arabe) arabe = false
      pris = n
    }
    if (!pris) {
      if (LIAISON.has(w[i])) liaisons += 2
      else if (LIAISON_LATIN.has(w[i])) liaisons++
      else if (w[i].length > 1) reste.push(w[i])
    }
    i += pris || 1
  }
  if (!termes.length && liaisons < 2) return null
  // Lieu : nom français, et « فوهران » (à Oran) sans sa lettre collée.
  const lieu = [reste, reste.map((x) => x.replace(/^[فبل](?=[\u0600-\u06ff]{3})/, ''))].map((r) => detectPlace(r.join(' '))).find((p) => p.label)
  const autres = lieu ? lieu.rest : reste.join(' ')
  // Un vrai nom suit un mot d’arabe courant (« مسجد النور ») : la phrase d’origine trouve mieux.
  if (termes.length && arabe && autres) return null
  const fr = [...new Set(termes)].join(' ')
  const out = [fr, autres, lieu?.label ?? ''].filter(Boolean).join(' ').trim()
  return out || null
}
