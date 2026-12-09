import { fail, json } from '@/platform/http'
import { recordError } from '@/platform/monitoring/errors'
import { DAILY, TASKS, WEEKLY, runTasks } from '@/taches'
import { alertTeam } from '@/platform/alerts'
import { SITE } from '@/platform/mail'

export const maxDuration = 300

/**
 * Tâches planifiées Vercel (vercel.json), fonctionnement « à la demande » (4 déc. 2026) :
 * - chaque jour : engagements datés et sauvegarde (`DAILY` dans src/taches.ts, sauvegarde quotidienne depuis le 8 déc. 2026) ; le dimanche, en plus, ménages (`WEEKLY`).
 * - traductions, photos libres, index de recherche : action `lancer_tache` (bouton signé), plus aucune passe planifiée.
 * Authentification : `Authorization: Bearer <CRON_SECRET>` (Vercel l’envoie seul). Sans secret : refus systématique.
 * Réponse 500 si une tâche échoue.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    await recordError(new Error('CRON_SECRET absent : tâche planifiée refusée'), { route: '/api/taches', routeType: 'tache' })
    return fail('Tâche désactivée : CRON_SECRET absent.', 503)
  }
  if (req.headers.get('authorization') !== `Bearer ${secret}`) return fail('Accès refusé.', 401)
  const sunday = new Date().toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Africa/Algiers' }) === 'Sunday'
  const r = await runTasks(sunday ? [...DAILY, ...WEEKLY] : DAILY)
  // Échec d’une tâche de la nuit (sauvegarde comprise) : alerte urgente, Telegram + email aux propriétaires (9 déc. 2026).
  if (!r.ok) {
    const lignes = r.echecs.map((k) => `• ${TASKS[k]?.titre ?? k} : ${String(r.taches[k]?.error ?? 'échec').slice(0, 160)}`).join('\n')
    await alertTeam({
      text: `🔴 Tâche de la nuit en échec\n${lignes}`,
      link: `${SITE}/admin/collections/task-runs`,
      urgent: { subject: `DALIL : ${r.echecs.includes('sauvegarde') ? 'sauvegarde' : 'tâche de la nuit'} en échec`, title: 'Une tâche de la nuit a échoué.' },
    })
  }
  return json(r, r.ok ? 200 : 500)
}
