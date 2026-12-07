import 'server-only'
import type { Payload } from 'payload'
import { getControls } from '@/platform/controls/Controls'
import { payload } from '@/platform/http'
import { botToken, telegramApi } from './send'

export type NotifyButton = { text: string; data: string }

/**
 * Destinataires des notifications de l’équipe (4 déc. 2026, décision de Rad : Saïd seul pour l’instant) :
 * Commandes › « Destinataires Telegram » si la liste est remplie, sinon le ou les comptes patron.
 * Prévu : un champ « Équipe » par destinataire pour envoyer plus tard les comptes rendus par équipe.
 */
export async function recipientChatIds(p: Payload, controls?: Awaited<ReturnType<typeof getControls>>): Promise<string[]> {
  const c = controls ?? (await getControls(p))
  const chosen = (c.notifyRecipients ?? []).map((r) => (typeof r.user === 'object' && r.user ? r.user.id : r.user)).filter((v): v is number => typeof v === 'number')
  const where = chosen.length ? { and: [{ id: { in: chosen } }, { telegramId: { exists: true } }] } : { and: [{ role: { equals: 'patron' } }, { telegramId: { exists: true } }] }
  const r = await p.find({ collection: 'users', where: where as never, limit: 10, depth: 0, overrideAccess: true })
  return [...new Set(r.docs.map((d) => String((d as { telegramId?: string | null }).telegramId ?? '').trim()).filter(Boolean))]
}

/**
 * Prévient l’équipe (destinataires ci-dessus, reliés à Telegram). Ne lève jamais d’erreur.
 * Boutons : `data` doit être signé (`signCallback` de ./callback) ; une donnée de plus de 64 octets est écartée.
 * Silencieux si le jeton manque, si Telegram est désactivé ou si tout est coupé (Commandes).
 */
export async function notifyStaff(text: string, opts?: { actionId?: string; buttons?: NotifyButton[][] }): Promise<void> {
  try {
    if (!botToken()) return
    const p = await payload()
    const c = await getControls(p)
    if (c.killSwitch === 'cut' || c.telegramEnabled === false) return
    const ids = await recipientChatIds(p, c)
    if (!ids.length) return
    const rows = (opts?.buttons ?? []).map((row) => row.filter((b) => b.text && Buffer.byteLength(b.data) <= 64).map((b) => ({ text: b.text.slice(0, 40), callback_data: b.data }))).filter((row) => row.length)
    const body = `${text}${opts?.actionId ? `\n\nRéf. ${opts.actionId}` : ''}`.slice(0, 4000)
    await Promise.all(ids.map((chat_id) => telegramApi('sendMessage', { chat_id, text: body, disable_web_page_preview: true, ...(rows.length ? { reply_markup: { inline_keyboard: rows } } : {}) }).catch(() => null)))
  } catch {
    // Une notification ne doit jamais faire échouer l’action qui l’a déclenchée.
  }
}

/** Bouton du miroir : rappel signé (`data`, 64 octets au plus) ou lien (`url`). */
export type MirrorButton = { text: string; data?: string; url?: string }
/** Canal d’origine, tel qu’affiché en tête du miroir. */
export const MIRROR_LABEL: Record<string, string> = { admin: '💻 /admin', mcp: '🤖 IA (MCP)', whatsapp: '🟢 WhatsApp', site: '🌐 site' }

/**
 * Miroir de continuité (7 déc. 2026, demande de Rad) : ce qu’un compte de l’équipe fait hors de Telegram
 * (/admin, WhatsApp, IA par MCP) est recopié dans SA conversation privée avec le bot. Telegram synchronise
 * cette conversation sur tous ses appareils (ordinateur, téléphone) : un seul fil lisible partout.
 * Destinataire : l’identifiant Telegram du compte lui-même, jamais un tiers. Coupé avec Telegram (Commandes).
 * `skipIfNotified` : pas de copie si ce compte reçoit déjà les notifications de l’équipe (évite le doublon).
 * Ne lève jamais d’erreur.
 */
export async function mirrorToOwner(p: Payload, userId: number, messages: { text: string; buttons?: MirrorButton[][] }[], opts?: { skipIfNotified?: boolean }): Promise<number> {
  try {
    if (!botToken() || !messages.length) return 0
    const c = await getControls(p)
    if (c.killSwitch === 'cut' || c.telegramEnabled === false) return 0
    const u = (await p.findByID({ collection: 'users', id: userId, depth: 0, overrideAccess: true }).catch(() => null)) as { telegramId?: string | null } | null
    const chat_id = String(u?.telegramId ?? '').trim()
    if (!chat_id) return 0
    if (opts?.skipIfNotified && (await recipientChatIds(p, c)).includes(chat_id)) return 0
    let sent = 0
    for (const m of messages) {
      const rows = (m.buttons ?? [])
        .map((row) => row.flatMap((b): ({ text: string; url: string } | { text: string; callback_data: string })[] => (b.url && /^https:\/\//.test(b.url) ? [{ text: b.text.slice(0, 40), url: b.url }] : b.data && Buffer.byteLength(b.data) <= 64 ? [{ text: b.text.slice(0, 40), callback_data: b.data }] : [])))
        .filter((row) => row.length)
      const ok = await telegramApi('sendMessage', { chat_id, text: m.text.slice(0, 4000), disable_web_page_preview: true, ...(rows.length ? { reply_markup: { inline_keyboard: rows } } : {}) }).then((r) => r.ok, () => false)
      if (ok) sent++
    }
    return sent
  } catch {
    return 0
  }
}
