import { Resend } from 'resend'
import { fail, json, payload } from '@/platform/http'
import { applyEvent, eventOfLastEvent } from '@/platform/mailing/track'
import { guard } from '@/platform/security/rateLimit'
import { recordInboundEmail } from '@/modules/messages'

/**
 * Webhook Resend : délivré, rebond, plainte, retard, échec → suivi des emails (/admin › Pilotage › Emails envoyés) ;
 * `email.received` (Resend Inbound) → demande « email » dans la boîte unique (contenu lu par l’API Receiving).
 * Authenticité (9 déc. 2026) : avec RESEND_WEBHOOK_SECRET, signature vérifiée (en-têtes svix-*) ; sans secret, le
 * contenu de l’événement n’est jamais cru : l’email est relu auprès de Resend avec notre clé (un faux identifiant
 * échoue, un vrai ne fait que rejouer un fait réel, sans doublon), et le débit est limité. Aucun secret à recopier.
 */
export async function POST(req: Request) {
  const key = process.env.RESEND_API_KEY
  if (!key) return fail('Webhook désactivé : RESEND_API_KEY absent.', 503)
  const secret = process.env.RESEND_WEBHOOK_SECRET
  const body = await req.text()
  let event: { type?: string; data?: { email_id?: string } }
  const resend = new Resend(key)
  if (secret) {
    try {
      event = resend.webhooks.verify({
        payload: body,
        headers: { id: req.headers.get('svix-id') ?? '', timestamp: req.headers.get('svix-timestamp') ?? '', signature: req.headers.get('svix-signature') ?? '' },
        webhookSecret: secret,
      }) as typeof event
    } catch {
      return fail('Signature invalide.', 401)
    }
  } else {
    const limited = await guard('resend-webhook', 600, 3600)
    if (limited) return limited
    try {
      event = JSON.parse(body)
    } catch {
      return fail('Événement illisible.', 400)
    }
  }
  const id = event.data?.email_id
  if (!id) return fail('Identifiant d’email absent.', 400)
  if (event.type === 'email.received') {
    const { data, error } = await resend.emails.receiving.get(id)
    if (error || !data) return fail('Email reçu illisible.', 502) // Resend renvoie le webhook plus tard
    return json({ ok: true, boite: await recordInboundEmail(await payload(), data) })
  }
  let type = event.type ?? ''
  if (!secret) {
    // Sans signature : l’état vient de Resend, jamais du corps reçu.
    const { data, error } = await resend.emails.get(id)
    if (error || !data) return fail('Email inconnu.', 404)
    type = eventOfLastEvent((data as { last_event?: string }).last_event)
  }
  const applied = await applyEvent(await payload(), type, id)
  return json({ ok: true, applique: applied })
}
