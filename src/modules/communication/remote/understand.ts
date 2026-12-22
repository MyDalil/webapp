import 'server-only'
import type { ActionDef } from '@/platform/actions/types'
import { teamAiCall } from '@/platform/ai'
import { parseAiChoice } from './parse'

const SYSTEM = [
  'Tu es la télécommande de DALIL, le guide de confiance de l’Algérie. Un membre de l’équipe t’écrit.',
  'Choisis UNE seule action dans la liste fournie et remplis son entrée selon son schéma JSON.',
  'N’invente aucune donnée : n’utilise que ce qui est écrit dans le message. Un champ inconnu reste absent.',
  'Le message peut être en darija algérienne (écriture arabe ou latine, 3 = ع, 7 = ح, 9 = ق), mêlée de français.',
  'Réponds uniquement par un objet JSON, sans texte autour :',
  '{"action": "<nom exact>", "input": { … }} ou, si aucune action ne convient ou s’il manque une information indispensable,',
  '{"action": null, "reply": "<question courte, en français ou en darija selon le message>"}.',
].join('\n')

/**
 * Langage naturel → une action et ses arguments (Claude Haiku). Null si l’IA est indisponible, hors budget ou sa
 * réponse invalide : l’appelant se limite alors aux commandes explicites. Chaque appel est compté dans ai-usage
 * (usage « channel », Claude Haiku).
 */
export async function understand(text: string, actions: ActionDef[]): Promise<{ action: string; input: Record<string, unknown> } | { action: null; reply: string } | null> {
  if (!actions.length) return null
  const list = actions.map((a) => ({ name: a.name, description: `${a.title} — ${a.description}`.slice(0, 300), lecture: a.readOnly, input: a.input }))
  const r = await teamAiCall(SYSTEM, `Actions disponibles :\n${JSON.stringify(list).slice(0, 24_000)}\n\nMessage :\n${text.slice(0, 2000)}`, 500, { feature: 'channel' })
  if (r === null) return null
  return parseAiChoice(r, actions.map((a) => a.name))
}
