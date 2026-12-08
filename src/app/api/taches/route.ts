import { fail, json } from '@/platform/http'
import { recordError } from '@/platform/monitoring/errors'
import { DAILY, WEEKLY, runTasks } from '@/taches'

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
  return json(r, r.ok ? 200 : 500)
}
