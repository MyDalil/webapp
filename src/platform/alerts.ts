import 'server-only'
import { payload } from '@/platform/http'
import { TEAM, esc, layout, send } from '@/platform/mail'
import { notifyStaff, type NotifyButton } from '@/platform/telegram/notify'

/**
 * Alertes de l’équipe (9 déc. 2026, liste validée par Rad) :
 * - Telegram pour tout ce qui compte (email reçu, demande du site, erreur, échec de sauvegarde ou de tâche), avec le lien /admin ;
 * - email en plus pour l’urgent seulement (erreur du site, échec de sauvegarde ou de tâche), aux comptes propriétaires
 *   (patron, admin) — jamais à salam@, qui renvoie vers la boîte de réception et doublerait l’alerte.
 * Ne lève jamais : une alerte ne doit pas faire échouer ce qui l’a déclenchée.
 */
export async function ownerEmails(): Promise<string[]> {
  try {
    const p = await payload()
    const r = await p.find({ collection: 'users', where: { role: { in: ['patron', 'admin'] } } as never, limit: 10, depth: 0, overrideAccess: true })
    return [...new Set(r.docs.map((d) => String((d as { email?: string }).email ?? '').trim().toLowerCase()).filter((e) => e.includes('@')))]
  } catch {
    return []
  }
}

export async function alertTeam(a: { text: string; link?: string; buttons?: NotifyButton[][]; urgent?: { subject: string; title: string; to?: string } }): Promise<void> {
  const body = a.link ? `${a.text}\n${a.link}` : a.text
  await notifyStaff(body, a.buttons ? { buttons: a.buttons } : undefined).catch(() => {})
  if (!a.urgent) return
  const to = a.urgent.to ? [a.urgent.to] : await ownerEmails()
  const html = layout(esc(a.urgent.title), `<p>${esc(a.text).replace(/\n/g, '<br>')}</p>`, a.link ? { label: 'Ouvrir dans /admin', href: a.link } : undefined)
  await Promise.all((to.length ? to : [TEAM]).map((t) => send(t, a.urgent!.subject, html).catch(() => false)))
}
