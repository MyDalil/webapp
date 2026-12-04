import { fail, json, payload } from '@/platform/http'
import { getControls } from '@/platform/controls/Controls'
import { recipientChatIds } from '@/platform/telegram/notify'
import { botToken, sendText } from '@/platform/telegram/send'
import { runTask } from '@/platform/tasks/run'
import { newActionId, runAction } from '@/registry'

export const maxDuration = 60

/**
 * Bilan du matin (vercel.json : 7 h UTC = 8 h heure d’Alger). Authentification : `Authorization: Bearer <CRON_SECRET>`.
 * Destinataires : Commandes › « Destinataires Telegram » (par défaut le patron, Saïd). Une fois par jour (`task-runs`).
 * Coupé si « Bilan du matin » est décoché, si Telegram est désactivé ou si tout est coupé.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) return fail('Tâche désactivée : CRON_SECRET absent.', 503)
  if (req.headers.get('authorization') !== `Bearer ${secret}`) return fail('Accès refusé.', 401)
  const outcome = await runTask('bilan-du-matin', async () => {
    const p = await payload()
    const c = await getControls(p)
    if (c.morningBrief === false || c.killSwitch === 'cut' || c.telegramEnabled === false) return { envoye: 0, raison: 'coupé dans Commandes' }
    if (!botToken()) return { envoye: 0, raison: 'TELEGRAM_BOT_TOKEN absent' }
    const ids = await recipientChatIds(p, c)
    if (!ids.length) return { envoye: 0, raison: 'aucun destinataire relié à Telegram' }
    const r = (await runAction('bilan_du_jour', {}, { principal: { kind: 'staff', userId: 0, role: 'admin', name: 'Bilan du matin' }, channel: 'cron', actionId: newActionId(), lang: 'fr' })) as { summary: string }
    const sent = await Promise.all(ids.map((id) => sendText(id, r.summary)))
    return { envoye: sent.filter((x) => x === 'envoyé').length, destinataires: ids.length }
  })
  return json({ ok: outcome.status !== 'failed', bilan: outcome }, outcome.status === 'failed' ? 500 : 200)
}
