import { transcribe } from '@/platform/ai/transcribe'
import { signCallback } from '@/platform/telegram/callback'
import type { Attachment, Button, RemoteChannel } from './core'
import type { SessionStore } from './sessions'

/**
 * Comparaison à l’aveugle de deux moteurs de voix (/voix, 22 déc. 2026, demande de Rad : « le meilleur, que ce soit Whisper ou mieux »).
 * L’équipe parle comme d’habitude (algérien, français, mélange) ; le bot écrit ce que chaque moteur a entendu, dans un ordre tiré au
 * sort et sans nom ; un bouton dit lequel est juste. Aucun vocal ni texte entendu n’est gardé : seuls les votes le sont.
 * Pendant le test, un vocal n’est jamais un ordre ; un message écrit reste traité comme d’habitude.
 */
export const MOTEURS = { actuel: { model: 'openai/whisper-1', nom: 'Whisper' }, nouveau: { model: 'openai/gpt-transcribe', nom: 'GPT-Transcribe' } } as const
type Moteur = keyof typeof MOTEURS
type Votes = Record<Moteur | 'egal' | 'aucun', number>
export type TestVoix = { n: number; ordre: Moteur[] | null; votes: Votes }
export const STEP = 'voix'
export const CIBLE = 20

type Ctx = { sessions: SessionStore; channel: RemoteChannel; chatId: string; send: (text: string, buttons?: Button[][]) => Promise<string> }
const neuf = (): TestVoix => ({ n: 0, ordre: null, votes: { actuel: 0, nouveau: 0, egal: 0, aucun: 0 } })
const lire = async (c: Ctx): Promise<TestVoix | null> => {
  const s = await c.sessions.get(c.channel, c.chatId)
  return s?.step === STEP ? (s.data as unknown as TestVoix) : null
}
const garder = (c: Ctx, t: TestVoix) => c.sessions.set(c.channel, c.chatId, { step: STEP, data: t as unknown as Record<string, unknown> })
const total = (v: Votes) => v.actuel + v.nouveau + v.egal + v.aucun

/** Résultat en mots simples ; moins de 20 phrases ou un écart de moins de 3 : pas de gagnant. */
export function bilanVoix(v: Votes): string {
  const n = total(v)
  if (!n) return 'Test arrêté. Aucune phrase notée.'
  const ecart = v.nouveau - v.actuel
  const verdict = n < CIBLE ? `Il manque ${CIBLE - n} phrases pour choisir.` : Math.abs(ecart) < 3 ? 'Trop proche pour choisir.' : `Le meilleur : ${ecart > 0 ? MOTEURS.nouveau.nom : MOTEURS.actuel.nom}.`
  return `Résultat sur ${n} phrases.\n${MOTEURS.actuel.nom} : ${v.actuel} · ${MOTEURS.nouveau.nom} : ${v.nouveau} · Égal : ${v.egal} · Aucun : ${v.aucun}\n${verdict}`
}

/** `/voix` démarre ; `/voix fin` arrête et donne le résultat. */
export async function commandeVoix(c: Ctx, args: string): Promise<string> {
  const t = await lire(c)
  if (/^(fin|stop)\b/i.test(args)) {
    await c.sessions.clear(c.channel, c.chatId)
    return c.send(t ? bilanVoix(t.votes) : 'Aucun test en cours. Tapez /voix pour commencer.')
  }
  if (!t) await garder(c, neuf())
  return c.send(t ? `Test en cours : ${total(t.votes)} sur ${CIBLE}. Envoyez un vocal.` : `Test de la voix : ${CIBLE} phrases.\nEnvoyez un vocal, comme vous parlez : algérien, français ou mélange.\nPendant le test, vos vocaux ne sont pas des ordres. Pour arrêter : /voix fin`)
}

/** Vocal reçu pendant un test : deux textes sans nom et quatre boutons. Null : aucun test en cours. */
export async function vocalTest(c: Ctx, voice: Attachment, hasard: () => number = Math.random): Promise<string | null> {
  const t = await lire(c)
  if (!t) return null
  const audio = await voice.load()
  if (!audio) return c.send('Vocal non reçu, renvoyez-le.')
  const ordre: Moteur[] = hasard() < 0.5 ? ['actuel', 'nouveau'] : ['nouveau', 'actuel']
  const textes = await Promise.all(ordre.map((m) => transcribe(audio.bytes, audio.mime, null, MOTEURS[m].model)))
  // Un moteur en panne fausserait le vote : la phrase n’est pas comptée.
  if (textes.some((x) => !x)) return c.send('Un des deux moteurs n’a pas répondu. Phrase non comptée, réessayez.')
  const n = t.n + 1
  const bouton = (text: string, choix: string): Button[] => {
    const data = signCallback('v', `${choix}-${n}`)
    return data ? [{ text, data }] : []
  }
  const rangees = [[...bouton('1 est juste', '1'), ...bouton('2 est juste', '2')], [...bouton('Pareil', 'e'), ...bouton('Aucun', 'x')]].filter((r) => r.length)
  if (!rangees.length) return c.send('Boutons indisponibles : test impossible.')
  await garder(c, { ...t, n, ordre })
  return c.send(`1. ${textes[0]!.slice(0, 700)}\n\n2. ${textes[1]!.slice(0, 700)}`, rangees)
}

/** Clic sur un bouton du test. Un seul vote par phrase. */
export async function voteVoix(c: Ctx, ref: string): Promise<string> {
  const t = await lire(c)
  if (!t) return c.send('Test terminé. Tapez /voix pour recommencer.')
  const [choix, n] = ref.split('-')
  if (!t.ordre || Number(n) !== t.n) return c.send('Déjà noté.')
  const gagnant = choix === '1' ? t.ordre[0] : choix === '2' ? t.ordre[1] : choix === 'e' ? 'egal' : 'aucun'
  const votes = { ...t.votes, [gagnant]: t.votes[gagnant] + 1 }
  if (total(votes) >= CIBLE) {
    await c.sessions.clear(c.channel, c.chatId)
    return c.send(bilanVoix(votes))
  }
  await garder(c, { ...t, ordre: null, votes })
  return c.send(`Noté : ${total(votes)} sur ${CIBLE}. Phrase suivante.`)
}
