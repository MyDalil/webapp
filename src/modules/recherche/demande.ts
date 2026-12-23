import { WILAYAS } from '@/platform/referentiel/catalog'
import { communesAll } from '@/platform/referentiel/communes'
import { enFrancais } from './darija'
import { metierDans, plain, type Metier } from './metiers'
import { detectPlace } from './place'

/**
 * Comprendre une vraie phrase, écrite ou dictée (23 déc. 2026, demande de Rad) : « Je recherche un dentiste à Alger vers le
 * centre » → dentistes, Alger, depuis le centre. Les mots de politesse et de liaison ne sont jamais cherchés dans les fiches
 * (constat : « centre » et « recherche » donnaient une bibliothèque).
 */
export type Demande = {
  /** Phrase sans mots inutiles, en français. */
  texte: string
  metier: Metier | null
  /** Mots restants : un nom (« Ghazli »), un détail (« italien »). */
  nom: string
  wilaya: string | null
  lieu: string | null
  /** Point de départ du classement : commune nommée, ou chef-lieu de la wilaya. */
  depuis: { lat: number; lng: number } | null
  /** Une commune est nommée (et pas seulement une wilaya). */
  commune: boolean
}

/** Mots de la conversation : retirés partout, sauf s’il ne reste rien. */
const VIDES = new Set(
  (
    'je j tu il on nous vous me m te moi toi se s ai as a avez avons ont est es suis sommes etes sont etait y ce c cet cette ces ca cela qui que qu quoi quel quelle quels quelles dont ou comment combien pourquoi ' +
    'recherche rechercher cherche chercher cherchons cherchez trouve trouver trouvez trouvons voudrais voudrait veux veut aimerais aimerait souhaite souhaiterais besoin faut faudrait peux peut pouvez pourriez pouvoir vu vois voir voyez savez sais dire dites dis donne donner donnez montre montrer montrez indique indiquer conseille conseiller connais connaissez aller va vais ' +
    'un une des le la les l d de du au aux et avec pour par sur dans vers chez en pres proche cote autour alentours environs ici la bas ' +
    'mon ma mes ton ta tes son sa ses notre votre nos vos enfant enfants fille fils famille ' +
    'bon bonne bons bonnes meilleur meilleure meilleurs meilleures tres bien pas cher chere plus moins svp stp plait merci bonjour salut salam alors euh hum donc voila urgent urgence rapidement vite maintenant aujourd hui demain ' +
    'ouvert ouverte ouverts adresse adresses numero telephone contact coordonnees liste quelqu quelque quelques part endroit lieu ville quartier region algerie ' +
    'i im am looking find search need want where is are there any some good best near me in at to the an of for please hello'
  ).split(' ')
)
/** « vers le centre », « au centre-ville », « en centre ville » : un point de départ, jamais un mot à chercher. */
const CENTRE = /\b(?:vers|dans|au|aux|en|pres|proche|cote|du|de|plein|near|in)\s+(?:(?:du|de|le|l|la|the)\s+)?(?:hyper\s*)?cent(?:re|er)(?:\s*ville)?\b|\bcentre\s*ville\b|\bcity cent(?:re|er)\b/

export const chefLieu = (wilaya: string) => {
  const name = plain(WILAYAS.find((w) => String(w.code) === wilaya)?.name ?? '').join(' ')
  const list = communesAll().filter((c) => String(c.wilaya) === wilaya && c.lat != null && c.lng != null)
  const c = list.find((x) => plain(x.name).join(' ') === name) ?? list.find((x) => plain(x.name).join(' ') === `${name} centre`)
  return c ? { lat: c.lat!, lng: c.lng! } : null
}

export function comprendre(q: string): Demande {
  const src = enFrancais(q) ?? q
  const flat = plain(src).join(' ')
  const centre = CENTRE.test(flat)
  const mots = (centre ? flat.replace(CENTRE, ' ') : flat).split(' ').filter(Boolean)
  // Le métier d’abord, sur la phrase entière : « où manger », « médecin des yeux » contiennent des mots de liaison.
  const m = metierDans(mots)
  const autour = m ? m.reste : mots
  const place = detectPlace(autour.filter((w) => !VIDES.has(w)).join(' '))
  const reste = (place.label ? place.rest : autour.join(' ')).split(' ').filter((w) => w && !VIDES.has(w))
  // « dentiste Alger centre » : le mot « centre » seul, avec un métier et une ville, est aussi un point de départ.
  const nom = reste.filter((w) => !(m && place.label && w === 'centre')).join(' ')
  const utiles = mots.filter((w) => !VIDES.has(w))
  return {
    texte: (utiles.length ? utiles : plain(src)).join(' '),
    metier: m?.metier ?? null,
    nom,
    wilaya: place.wilaya,
    lieu: place.label,
    depuis: place.near ?? (place.wilaya ? chefLieu(place.wilaya) : null),
    commune: Boolean(place.near),
  }
}
