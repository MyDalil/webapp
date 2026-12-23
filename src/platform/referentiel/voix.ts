import { WILAYAS } from './catalog'
import { WILAYA_VARIANTS, placeWords } from './placeNames'

/**
 * Voix (22 déc. 2026, demande de Rad : transcription et correction en direct, comme Wispr Flow).
 * Fonctions pures, sans réseau ni IA : même résultat dans le navigateur, le bot et les tests.
 */
export type VilleEntendue = { nom: string; start: number; end: number }
const NOMS = WILAYAS.flatMap((w) => [w.name, ...(WILAYA_VARIANTS[w.code] ?? [])].map((x) => ({ nom: w.name, mots: placeWords(x) }))).filter((x) => x.mots.length && x.mots.join('').length > 2)
const PREP = new Set(['a', 'au', 'aux', 'en', 'dans', 'vers', 'pres', 'sur', 'de', 'du', 'f', 'fi', 'في', 'in', 'at', 'near'])

/** `placeWords` ignore les mots d’une lettre (« à ») : ils sont gardés ici, sans accent. */
const plat = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f,;:.!?،]/g, '').toLowerCase()
type Mot = { brut: string; n: string }
/** Mots de la phrase et leur forme comparable (sans accent ni ponctuation). */
const decoupe = (s: string): Mot[] => s.trim().split(/\s+/).filter(Boolean).map((brut) => ({ brut, n: placeWords(brut).join('') || plat(brut) }))

/** Dernière wilaya nommée dans la phrase (positions en mots) ; le nom le plus long gagne. */
export function villeEntendue(phrase: string): VilleEntendue | null {
  const mots = decoupe(phrase)
  let best: VilleEntendue | null = null
  for (const { nom, mots: m } of NOMS) {
    const cible = m.join('')
    for (let i = 0; i < mots.length; i++) {
      let acc = ''
      for (let j = i; j < mots.length && acc.length <= cible.length; j++) {
        acc += mots[j].n
        // Darija et arabe : la préposition se colle au nom (« فسطيف » = à Sétif).
        if ((acc === cible || (/^[فبل]/.test(acc) && acc.slice(1) === cible)) && (!best || i > best.start || (i === best.start && j + 1 > best.end))) best = { nom, start: i, end: j + 1 }
      }
    }
  }
  return best
}

/** « non », seul, est aussi un mot ordinaire (« piscine non mixte ») : il ne corrige qu’une ville par une autre ville. */
const FAIBLE = new Set(['non', 'no', 'لا', 'plutot', 'لالا', 'lala', 'lalla'])
/** « machi Saïda », « pas Saïda » : la ville nommée juste après est celle qu’il faut retirer. */
const PAS = new Set(['pas', 'not', 'machi', 'ماشي', 'مشي', 'مش'])
const FORTS = ['non non', 'لا لا', 'la la', 'euh non', 'pardon', 'je veux dire', 'je voulais dire', 'en fait', 'i mean', 'sorry', 'actually', 'قصدي', 'نقصد', 'سمحلي', 'اسمحلي', 'سمحيلي', 'غلطت', 'smahli', 'smahli non', 'smahli lala', 'samhili', 'neqsed', 'nqsed', 'ghlatt', 'ghlett'].map((x) => x.split(' ').map((y) => placeWords(y).join('') || plat(y)))

/**
 * Correction parlée : « ophtalmo à Saïda, non, à Sétif » → « ophtalmo à Sétif ». La correction remplace, elle ne s’ajoute pas.
 * Rend aussi ce qui a été retiré, pour le montrer et l’annuler. Dans le doute, la phrase reste entière.
 */
export function corrigeDictee(phrase: string): { texte: string; retire: string | null; avant: string | null } {
  let r = corrigeUneFois(phrase)
  const dernier = r
  // Plusieurs corrections de suite (« à Alger, non, à Oran, non, à Sétif ») : cinq au plus.
  for (let i = 0; i < 5; i++) {
    const next = corrigeUneFois(r.texte)
    if (next.retire === null) break
    r = next
  }
  return { texte: r.texte, retire: dernier.retire, avant: dernier.avant ? corrigeDictee(dernier.avant).texte : null }
}

/** « à Saïda, machi Saïda, à Sétif » : le groupe nié devient une correction simple ; en fin de phrase, il disparaît. */
function retireNie(mots: Mot[]): Mot[] {
  for (let i = 1; i < mots.length - 1; i++) {
    if (!PAS.has(mots[i].n)) continue
    const debut = PREP.has(mots[i + 1].n) ? i + 2 : i + 1
    const v = [1, 2, 3].map((n) => ({ n, v: villeEntendue(mots.slice(debut, debut + n).map((m) => m.brut).join(' ')) })).find((x) => x.v?.start === 0 && x.v.end === x.n)
    if (!v) continue
    const de = i > 1 && FAIBLE.has(mots[i - 1].n) ? i - 1 : i
    const apres = mots.slice(debut + v.n)
    return apres.length ? [...mots.slice(0, de), { brut: 'non', n: 'non' }, ...apres] : mots.slice(0, de)
  }
  return mots
}

function corrigeUneFois(phrase: string): { texte: string; retire: string | null; avant: string | null } {
  const entier = decoupe(phrase)
  const mots = retireNie(entier)
  const intact = { texte: mots === entier ? phrase.trim() : mots.map((m) => m.brut).join(' ').replace(/[,;:]+$/, ''), retire: null, avant: null }
  let coupe: { de: number; a: number; fort: boolean } | null = null
  for (let i = 1; i < mots.length - 1; i++) {
    const fort = FORTS.filter((f) => f.every((x, k) => mots[i + k]?.n === x)).sort((a, b) => b.length - a.length)[0]
    if (fort) { coupe = { de: i, a: i + fort.length, fort: true }; i += fort.length - 1 }
    else if (FAIBLE.has(mots[i].n)) coupe = { de: i, a: i + 1, fort: false }
  }
  if (!coupe || coupe.a >= mots.length) return intact
  const joint = (m: Mot[]) => m.map((x) => x.brut).join(' ').replace(/[,;:]+$/, '').trim()
  const avant = mots.slice(0, coupe.de)
  const apres = mots.slice(coupe.a)
  const v1 = villeEntendue(joint(avant))
  const v2 = villeEntendue(joint(apres))
  const reste2 = v2 ? apres.filter((m, i) => (i < v2.start || i >= v2.end) && !PREP.has(m.n)) : apres.filter((m) => !PREP.has(m.n))
  if (v1 && v2) {
    // La phrase recommence entière (« dentiste à Oran, non, ophtalmo à Sétif ») ou seule la ville change.
    if (reste2.length) return { texte: joint(apres), retire: joint(avant), avant: joint(avant) }
    return { texte: joint([...avant.slice(0, v1.start), ...apres.slice(v2.start, v2.end), ...avant.slice(v1.end)]), retire: joint(avant.slice(v1.start, v1.end)), avant: joint(avant) }
  }
  if (!coupe.fort || !reste2.length) return intact
  // Le besoin change, la ville reste : « dentiste à Oran, pardon, ophtalmo » → « ophtalmo à Oran ».
  if (v1 && !v2) {
    const de = v1.start > 0 && PREP.has(avant[v1.start - 1].n) ? v1.start - 1 : v1.start
    return { texte: joint([...apres, ...avant.slice(de, v1.end)]), retire: joint(avant.slice(0, de)), avant: joint(avant) }
  }
  return intact
}

const distance = (a: string, b: string) => {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[b.length]
}
/** Squelette sonore : consonnes seules, sons voisins confondus (d/t, b/p, g/k/q, z/s). « Saïda » et « Sétif » : « st » et « stf ». */
const son = (s: string) => s.replace(/ou/g, '').replace(/[aeiouyh]/g, '').replace(/d/g, 't').replace(/b/g, 'p').replace(/[gqc]/g, 'k').replace(/z/g, 's').replace(/(.)\1+/g, '$1')
/** Wilayas qui se ressemblent à l’oreille : mêmes sons d’abord, puis même début et le moins de lettres différentes. */
export function villesProches(nom: string, max = 5): string[] {
  const a = placeWords(nom).join('')
  return WILAYAS.filter((w) => w.name !== nom)
    .map((w) => {
      const b = placeWords(w.name).join('')
      const [sa, sb] = [son(a), son(b)]
      // La fin d’un nom est souvent avalée : un son qui commence l’autre compte comme très proche.
      const avale = Math.min(sa.length, sb.length) >= 2 && (sa.startsWith(sb) || sb.startsWith(sa)) ? 0.6 : 0
      return { nom: w.name, d: distance(sa, sb) / Math.max(sa.length, sb.length, 1) + distance(a, b) / Math.max(a.length, b.length) - (a[0] === b[0] ? 0.5 : 0) - avale }
    })
    .sort((x, y) => x.d - y.d || x.nom.localeCompare(y.nom, 'fr'))
    .slice(0, max)
    .map((x) => x.nom)
}

/** Mots donnés au moteur de voix pour mieux reconnaître les lieux. */
export const MOTS_LIEUX = WILAYAS.map((w) => w.name)

const ARABE = /[\u0600-\u06ff]/
/** Nom affiché d’une wilaya : arabe sur la page arabe, « Algiers » en anglais, sinon le nom officiel. */
export function nomVille(nom: string, lang: string): string {
  if (lang === 'en' && nom === 'Alger') return 'Algiers'
  if (lang !== 'ar') return nom
  return WILAYA_VARIANTS[WILAYAS.find((w) => w.name === nom)?.code ?? 0]?.[0] ?? nom
}

/** La phrase coupée autour de la ville, pour la montrer à part ; null sans ville. */
export function autourVille(phrase: string): { avant: string; ville: string; nom: string; apres: string } | null {
  const v = villeEntendue(phrase)
  if (!v) return null
  const m = phrase.trim().split(/\s+/)
  return { avant: m.slice(0, v.start).join(' '), ville: m.slice(v.start, v.end).join(' ').replace(/[,;:.!?،]+$/, ''), nom: v.nom, apres: m.slice(v.end).join(' ') }
}

/** Remplace la ville entendue par celle choisie, dans l’écriture de la phrase (arabe ou latine). */
export function changeVille(phrase: string, nom: string, lang: string): string {
  const p = autourVille(phrase)
  if (!p) return phrase
  const arabe = ARABE.test(phrase)
  const colle = arabe && /^[فبل]/.test(p.ville) && !nomVille(p.nom, 'ar').startsWith(p.ville[0]) ? p.ville[0] : ''
  return [p.avant, colle + nomVille(nom, arabe ? 'ar' : lang === 'ar' ? 'fr' : lang), p.apres].filter(Boolean).join(' ')
}

export const TOUTES_LES_VILLES = WILAYAS.map((w) => w.name)
