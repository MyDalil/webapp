import { headers } from 'next/headers'
import { converse } from '@/modules/communication'
import { isStaffUser } from '@/platform/access'
import { principalFromUser } from '@/platform/actions/context'
import { MAX_AUDIO_BYTES, transcribe, transcriptionConfigured } from '@/platform/ai/transcribe'
import { fail, json, payload } from '@/platform/http'
import { hit } from '@/platform/security/rateLimit'
import { currentThread } from '@/platform/threads/store'
import { actionsFor, newActionId, runAction } from '@/registry'

export const maxDuration = 60
export const dynamic = 'force-dynamic'

/**
 * Barre de conversation de /admin (5 déc. 2026) : même orchestrateur, même fil de travail et mêmes savoir-faire que
 * Telegram et l’IA via MCP. Équipe connectée seulement (session /admin). L’IA prépare ; publier, envoyer, payer
 * restent des liens signés à confirmer par Rad ou Saïd.
 * GET : fil de travail en cours (20 derniers échanges, tous canaux). POST : message écrit (JSON) ou dictée (audio).
 */
async function staff() {
  const p = await payload()
  const { user } = await p.auth({ headers: await headers() })
  if (!isStaffUser(user)) return null
  const principal = principalFromUser({ ...(user as object), collection: 'users' })
  return principal.kind === 'staff' ? { p, principal } : null
}

export async function GET() {
  const s = await staff()
  if (!s) return fail('Accès réservé à l’équipe.', 401)
  const t = await currentThread(s.p, s.principal.userId, 'admin').catch(() => null)
  return json({ titre: t?.title ?? null, echanges: (t?.memory ?? []).filter((m) => m.role !== 'tool').slice(-20).map((m) => ({ role: m.role, texte: m.text, canal: m.channel, le: m.at })) })
}

export async function POST(req: Request) {
  const origin = req.headers.get('origin')
  if (origin && origin !== new URL(req.url).origin) return fail('Origine refusée.', 403)
  const s = await staff()
  if (!s) return fail('Accès réservé à l’équipe.', 401)
  if ((await hit('admin-conversation', String(s.principal.userId), 120, 3600).catch(() => 0)) > 0) return fail('Trop de messages : réessayez dans quelques minutes.', 429)
  let text = ''
  let heard: string | null = null
  if ((req.headers.get('content-type') ?? '').startsWith('multipart/form-data')) {
    const form = await req.formData().catch(() => null)
    const audio = form?.get('audio')
    if (!(audio instanceof Blob) || !audio.size) return fail('Audio manquant.')
    if (audio.size > MAX_AUDIO_BYTES) return fail('Audio trop long.', 413)
    if (!transcriptionConfigured()) return fail('Dictée indisponible : écrivez votre message.', 503)
    heard = await transcribe(new Uint8Array(await audio.arrayBuffer()), audio.type || 'audio/webm', null)
    if (!heard) return fail('Dictée non comprise : réessayez ou écrivez votre message.', 422)
    text = heard
  } else {
    const body = (await req.json().catch(() => null)) as { message?: unknown } | null
    text = typeof body?.message === 'string' ? body.message.trim().slice(0, 6000) : ''
  }
  if (!text) return fail('Message vide.')
  const messages = await converse(s.p, s.principal, text, 'admin', { actionsFor, runAction, newActionId })
  if (!messages) return json({ entendu: heard, messages: [{ text: 'IA indisponible pour le moment. Réessayez, ou utilisez Telegram (/aide).', links: [] }] }, 503)
  return json({ entendu: heard, messages })
}
