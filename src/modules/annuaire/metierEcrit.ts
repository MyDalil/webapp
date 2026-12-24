/**
 * Le métier écrit dans le nom, comparé à la catégorie (24 déc. 2026, demande de Rad : aucune fiche mal rangée, dans aucune catégorie).
 * Une seule règle pour tout l’annuaire, sans IA, testée : appliquée à l’import et par migration. Rien n’est deviné : un nom qui ne
 * dit pas le métier, ou qui en dit deux, rend null et la fiche garde sa catégorie.
 */
type Regle = { vers: string; si: RegExp; sauf?: RegExp; depuis?: string[] }

/** Minuscules, sans accents ; une seule écriture de l’alif. En arabe, « ؤ » devient « و » et « ئ » devient « ي » : écrire les règles ainsi. */
const plat = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f]/g, '').toLowerCase().replace(/[’`]/g, "'").replace(/œ/g, 'oe').replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ').trim()

/** Ces noms viennent du lieu, pas du métier : arrêt « Université », poste « Hammam Debagh », « place de la mosquée »… */
const NOM_DE_LIEU = new Set(['Gares et stations', 'Bureaux de poste', 'Lacs et oasis', 'Plages', 'Sites archéologiques', 'Parcs naturels et réserves', 'Cascades, gorges et grottes'])

const SANTE = new Set(['Médecins', 'Dentistes', 'Cliniques', 'Hôpitaux', 'Laboratoires'])

const SPECIALITE =
  /neurochirurg|chirurgien\b|chirurgie (vascul|pediatr|general|orthop|plast)|psychiatr|psychaitre|endocrinolog|diabetolog|gastro.?enterolog|\borl\b|pneumolog|pneumo.phtisio|rhumatolog|rheumatolog|nephrolog|orthoped|gynecolog|pediatre|cardiolog|ophtalmolog|dermatolog|\burolog|neurolog|angiolog|infectiolog|hematolog|allergolog|medecin (generaliste|specialiste|interne)|medecine (generale|interne)|general medicine|kinesitherap|orthophon|psycholog/
const MEDECIN_AR = /عيادة (الدكتور|الطبيب)|(?<![ء-ي])(ا?خصايي|مختص|متخصص)|(?<![ء-ي])[ولب]?(طب|لامراض|امراض|جراحة) (ال(?!بديل|هواتف|بيطر)|نساء|قلب|عيون|عظام)|(?<![ء-ي])[ولب]?طب (داخلي|عام)|الطب العام/
const PAS_CABINET = /clinique|clinic\b|hopital|hospital|مستشفى|مصحة|\bchu\b|\behs\b|\beph\b|centre|center|مركز|service |ecole|faculte|formation|institut|universit|laborato|\blab|imag|radio|scan|analys|مخبر|تحاليل|التصوير|اشعة|pharmac|صيدل|veterin|بيطر|materiel|equip|vente|optic|optique|esthet|تجميل|dentaire|dentist|dental|اسنان|association|جمعية|societe|syndicat|salon|congres|مصلحة|موسسة|epsp|urgence|consultation|semep|cubaco|matelas|بديل/

const REGLES: Regle[] = [
  { vers: 'Vétérinaires', si: /veterinaire|\bveto\b|بيطر/, sauf: /ecole|school|institut|inspection|ordre|pharma|direction|ferme|laborato|national/ },
  { vers: 'Pharmacies', si: new RegExp(`^(la |grande |nouvelle )?(para)?pharmacie\\b|^صيدلي`), sauf: /centrale|hopita|faculte|ecole|laborato|distribut|grossiste|veterin/ },
  { vers: 'Dentistes', si: /dentaire\b|\bdentist|\bdental\b|orthodont|stomatolog|parodontolog|(ل|ال|(?<![ء-ي]))اسنان/, sauf: /ecole|faculte|materiel|supply|prothes|laborato|\blab|vente|equip|depot|formation|institut|universit|comptoir|ordre|ordinal|مخبر|clinique m|et dentaire|hopital|\bchu\b/ },
  { vers: 'Laboratoires', si: /laboratoire.{0,12}(d'? ?analyses? (med|bio)|biolog)|^laboratoire d'? ?analyses\b|\blabo d'analys|مخبر (ال)?تحاليل/, sauf: /ecole|universit|faculte|qualite|essai|alimentaire|\beau\b|sol\b/ },
  { vers: 'Cliniques', si: /^(poly)?clinique\b|^العيادة المتعددة|^عيادة متعددة/, sauf: /dent|veterin|auto|phone|\bpc\b|ordinateur|اسنان|بيطر|beaut|coiff|esthet|hidjama|hijama|bien etre/ },
  { vers: 'Hôpitaux', si: /^(hopital|chu|ehu|ehs|eph)\b|^(ال)?مستشفى/, sauf: /veterin|\brue\b|residence|ecole/ },
  { vers: 'Mosquées', si: new RegExp(`^(mosquee|masjid)\\b|^مسجد`), sauf: /ecole|restaurant|\bcite\b|place|station|arret|coranique|biblio|\brue\b|cafe|pharmac|boulang|salle|synagogue/, depuis: ['Administrations', 'Écoles', 'Parcs', 'Agences immobilières', 'Monuments et sites historiques', 'Services municipaux'] },
  { vers: 'Crèches', si: /\bcreche\b|jardin d'? ?enfants?\b|روضة/, sauf: /formation|ecole (primaire|privee)|مكتبة|جمعية/ },
  { vers: 'Auto-écoles', si: /auto[ -]?ecole|تعليم السياقة/ },
  { vers: 'Lycées', si: /^lyc[e]+e?\b|^technicum\b|^ثانوية/ },
  { vers: 'Collèges', si: /^cem\b|^college\b|^collegue\b|^(متوسطة|اكمالية)/, sauf: /universit|freres|medic/ },
  { vers: 'Écoles primaires', si: /^ecole (primaire|fondamentale)\b|^(ال)?مدرسة (ال)?ابتدايية|^ابتدايية/ },
  { vers: 'Universités', si: /^universite\b|^faculte\b|^جامعة |^كلية /, sauf: /residence|\bcite\b|\bcous\b|station|arret|restaurant|biblio|مكتبة/ },
  { vers: 'Hôtels', si: /^hotel\b|^فندق/, sauf: /de ville|de police|impots|restaurant|ecole|hoteler|finances|station|مشروع|\bprojet\b/ },
  { vers: 'Agences de voyages', si: /agence de (tourisme|voyages?)|\btravel\b|^voyages\b|وكالة (ال)?(سياح|اسفار|سفر)/, sauf: /gare|bagage|transport|hotel|maroquin|valise|restaurant|pizz|cafe|\boued/, depuis: ['Administrations', 'Restaurants', 'Cafés', 'Alimentation', 'Habillement', 'Gares et stations', 'Construction', 'Artisans', 'Équipement de la maison', 'Conseil aux entreprises'] },
  { vers: 'Restaurants', si: /^(restaurant|pizzeria)\b|^مطعم/, sauf: /universit|ecole|scolaire|hotel|cafe|patisserie/ },
  { vers: 'Pâtisseries', si: /^(patisserie|boulangerie)\b|^(مخبزة|حلويات)/, sauf: /ecole|formation|equip|materiel|pizz/ },
  { vers: 'Cafés', si: /^(cafe|cafeteria|coffee)\b|^مقهى/, sauf: /restau|torref|machine|internet|cyber|biblio|boutique|universit|chergui/ },
  { vers: 'Banques', si: /^(bna|badr|bdl|cnep)\b|^banque (de l'agriculture|nationale|exterieure|de developpement)/, sauf: /siege social|بلدية/ },
  { vers: 'Notaires', si: /^(notaire|etude notariale|موثق|مكتب (ال)?توثيق)/, sauf: /ordre|chambre/ },
  { vers: 'Comptables', si: /^(cabinet )?(de )?(expert[- ])?comptab|commissaire aux comptes/, sauf: /formation|ecole|agence comptable/ },
  { vers: 'Architectes', si: /bureau d'? ?etudes?.*d'architecture|^architecte\b|cabinet d'architect/ },
  { vers: 'Agences immobilières', si: /agence immobili|وكالة عقاري/ },
  { vers: 'Hammams', si: /^hammam\b|^حمام /, sauf: /hotel|commune|ecole|gare|cite|complexe|thermal|station|poste|restaurant|route/, depuis: ['Spas', 'Salles de sport', 'Installations sportives', 'Soins esthétiques'] },
  { vers: 'Salles de sport', si: /salle de (sports?|muscul|gym)|\bfitness\b|\bgym\b|قاعة (ال)?رياضة/, sauf: /vetement|equip|boutique|food|nutrition|store|shop|magasin|market|piscine|aqua|swim|eurosport/ },
  { vers: 'Stations-service', si: /^(naftal|station[- ]service)\b|^محطة (ال)?(وقود|بنزين|خدمات)/, sauf: /direction|siege|lavage|laverie|formation|centre|district/ },
  { vers: 'Librairies', si: /^librairie\b|^مكتبة.*(وراقة|قرطاسية|ادوات مدرسية)|librairie.*مكتبة/ },
  { vers: 'Bibliothèques', si: /^bibliotheque\b|^المكتبة (البلدي|العمومي|الرئيسي)/, sauf: /librairie|مكتبة (?!البلدي|العمومي|الرئيسي|كلية)/ },
  { vers: 'Services municipaux', si: /^(apc|mairie)\b|^commune d|^(مقر )?بلدية /, sauf: /ancienne|musee|parc/ },
  { vers: 'Tribunaux', si: /^tribunal\b|^cour d'(?!eau)|^محكمة|^مجلس قضاء/, sauf: /compte|langue|soutien|ancien/ },
  { vers: 'Soins esthétiques', si: /\b(coiffure|coiffeur|barber|barbershop)\b|institut de beaute|salon de beaute/, sauf: /ecole|formation|equip|materiel|grossiste|hammam/ },
]

export function metierEcrit(nom: string, nomAr: string | null | undefined, categorie: string): string | null {
  if (NOM_DE_LIEU.has(categorie)) {
    // Seule une auto-école ne donne jamais son nom à un arrêt ni à un bureau de poste.
    return /تعليم السياقة|auto[ -]?ecole/.test(plat(nom)) ? 'Auto-écoles' : null
  }
  const noms = [plat(nom), plat(nomAr ?? '')].filter(Boolean)
  const tout = noms.join(' | ')
  const dits = REGLES.filter((r) => noms.some((x) => r.si.test(x)) && !r.sauf?.test(tout) && (!r.depuis || r.depuis.includes(categorie) || r.vers === categorie)).map((r) => r.vers)
  // La catégorie actuelle est dite par le nom : la fiche est bien rangée.
  if (dits.includes(categorie)) return null
  if (dits.length === 1) return dits[0]
  if (dits.length > 1) return null
  // Hors santé : une spécialité seule ne suffit pas (« matelas orthopédique ») ; il faut aussi le cabinet ou le docteur.
  const soin = SANTE.has(categorie) || /\bcabinet\b|\bdr\b|docteur|عيادة|دكتور|gue\b/.test(tout)
  if (soin && categorie !== 'Médecins' && !PAS_CABINET.test(tout) && noms.some((x) => SPECIALITE.test(x) || MEDECIN_AR.test(x) || /^cabinet (medical|(du |de )?(dr|docteur))\b/.test(x))) return 'Médecins'
  return null
}

/** Début de la phrase d’introduction d’une fiche, par catégorie (« Collège à Ouargla… »). */
const NOM_SIMPLE: Record<string, string> = {
  'Médecins': 'Cabinet médical', 'Dentistes': 'Cabinet dentaire', 'Cliniques': 'Clinique', 'Hôpitaux': 'Hôpital', 'Laboratoires': 'Laboratoire d’analyses', 'Pharmacies': 'Pharmacie', 'Vétérinaires': 'Cabinet vétérinaire', 'Hijama': 'Centre de hijama',
  'Mosquées': 'Mosquée', 'Crèches': 'Crèche ou jardin d’enfants', 'Auto-écoles': 'Auto-école', 'Lycées': 'Lycée', 'Collèges': 'Collège', 'Écoles primaires': 'École primaire', 'Universités': 'Établissement universitaire', 'Hôtels': 'Hôtel',
  'Agences de voyages': 'Agence de voyages', 'Restaurants': 'Restaurant', 'Pâtisseries': 'Boulangerie ou pâtisserie', 'Cafés': 'Café', 'Banques': 'Agence bancaire', 'Notaires': 'Étude notariale', 'Comptables': 'Cabinet comptable', 'Architectes': 'Bureau d’architecture',
  'Agences immobilières': 'Agence immobilière', 'Hammams': 'Hammam', 'Salles de sport': 'Salle de sport', 'Stations-service': 'Station-service', 'Librairies': 'Librairie', 'Bibliothèques': 'Bibliothèque', 'Services municipaux': 'Service municipal', 'Tribunaux': 'Tribunal',
  'Soins esthétiques': 'Institut de beauté ou de soins', 'Services automobiles': 'Service automobile', 'Administrations': 'Administration',
}
/** Phrase d’introduction après un changement de catégorie : seul le métier change, le reste (ville, source) reste mot pour mot. */
export function introDuMetier(intro: string | null, ville: string, categorie: string): string | null {
  const at = intro?.indexOf(` à ${ville}`) ?? -1
  return at >= 0 && NOM_SIMPLE[categorie] ? NOM_SIMPLE[categorie] + intro!.slice(at) : intro
}

/** « École élémentaire » posé par la source sur un collège dont le nom arabe dit « متوسطة » : le nom français suit. */
export const nomDuCollege = (nom: string, categorie: string) => (categorie === 'Collèges' ? nom.replace(/^École élémentaire\b/, 'Collège') : nom)
