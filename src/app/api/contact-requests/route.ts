import { clean, fail, json } from '@/platform/http'
import { readSession, saveSession } from '@/modules/membres'
import { record } from '@/modules/messages'
import { guard } from '@/platform/security/rateLimit'
import { proofError } from '@/platform/security/proof'
import { botFields } from '@/platform/security/spam'

export async function POST(req: Request) {
  const limited = await guard('contact', 10, 3600)
  if (limited) return limited
  const robot = await proofError(req)
  if (robot) return fail(robot, 403)
  const body = await req.json().catch(() => null)
  const message = clean(body?.message, 5000)
  if (message.length < 10) return fail('Expliquez votre besoin en quelques mots.')
  // Texte aléatoire de robot : réponse normale, rien n’est enregistré.
  if (botFields(body)) return json({ ok: true })
  const professionalSlug = clean(body?.professionalSlug, 200)
  const s = await readSession()
  if (!s) return fail('Connectez-vous pour envoyer une demande.', 401)
  await record('contact', `Contact : ${professionalSlug || 'professionnel'}`, { professionalSlug, message }, undefined, s.sid)
  s.state.contacts.unshift({ professionalSlug, message, createdAt: new Date().toISOString() })
  await saveSession(s.id, { state: s.state })
  return json({ ok: true })
}
