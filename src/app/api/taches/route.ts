import { fail, json, payload } from '@/platform/http'
import { recordError } from '@/platform/monitoring/errors'
import { DAILY, TASKS, WEEKLY, runTasks } from '@/taches'
import { alertTeam } from '@/platform/alerts'
import { SITE } from '@/platform/mail'
import { failureGuide, outageGuide } from '@/platform/tasks/guide'
import { holdConfirm } from '@/platform/confirmations/store'
import { pendingRef, signCallback } from '@/platform/telegram/callback'
import type { NotifyButton } from '@/platform/telegram/notify'

export const maxDuration = 300

/**
 * Tâches planifiées Vercel (vercel.json), fonctionnement « à la demande » (4 déc. 2026) :
 * - chaque jour : engagements datés et sauvegarde (`DAILY` dans src/taches.ts, sauvegarde quotidienne depuis le 8 déc. 2026) ; le dimanche, en plus, ménages (`WEEKLY`).
 * - traductions, photos libres, index de recherche : action `lancer_tache` (bouton signé), plus aucune passe planifiée.
 * Authentification : `Authorization: Bearer <CRON_SECRET>` (Vercel l’envoie seul). Sans secret : refus systématique.
 * Réponse 500 si une tâche échoue. Résilience (18 déc. 2026) : tâches isolées, une reprise automatique, procédure en
 * français et bouton « Relancer » dans l’alerte, alerte même si la passe entière est impossible.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    await recordError(new Error('CRON_SECRET absent : tâche planifiée refusée'), { route: '/api/taches', routeType: 'tache' })
    return fail('Tâche désactivée : CRON_SECRET absent.', 503)
  }
  if (req.headers.get('authorization') !== `Bearer ${secret}`) return fail('Accès refusé.', 401)
  const sunday = new Date().toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Africa/Algiers' }) === 'Sunday'
  let r: Awaited<ReturnType<typeof runTasks>>
  try {
    r = await runTasks(sunday ? [...DAILY, ...WEEKLY] : DAILY)
  } catch (e) {
    // Passe entière impossible (base injoignable le plus souvent) : alerte quand même. L’email part sans la base.
    await alertTeam({ text: outageGuide((e as Error).message ?? String(e)), urgent: { subject: 'DALIL : la tâche de nuit n’a pas pu tourner', title: 'La tâche de nuit n’a pas pu tourner.' } }).catch(() => {})
    return fail('Tâche de nuit impossible.', 500)
  }
  // Échec après la reprise automatique : procédure en français et bouton « Relancer » par tâche (clic unique, 7 jours).
  if (!r.ok) {
    const lignes = r.echecs.map((k) => failureGuide(k, TASKS[k]?.titre ?? k, String(r.taches[k]?.error ?? 'échec'))).join('\n')
    const buttons: NotifyButton[][] = []
    for (const k of r.echecs.slice(0, 6)) {
      const id = await holdConfirm(await payload(), { action: 'lancer_tache', input: { tache: k }, titre: `Relancer : ${TASKS[k]?.titre ?? k}` }).catch(() => null)
      const data = id ? signCallback('x', pendingRef(id)) : null
      if (data) buttons.push([{ text: `Relancer : ${(TASKS[k]?.titre ?? k).slice(0, 28)}`, data }])
    }
    await alertTeam({
      text: `🔴 Tâche de la nuit en échec\n${lignes}`,
      link: `${SITE}/admin/collections/task-runs`,
      buttons,
      urgent: { subject: `DALIL : ${r.echecs.includes('sauvegarde') ? 'sauvegarde' : 'tâche de la nuit'} en échec`, title: 'Une tâche de la nuit a échoué.' },
    })
  }
  return json(r, r.ok ? 200 : 500)
}
