import 'server-only'
import type { ActionDef } from '@/platform/actions/types'
import { getControls } from '@/platform/controls/Controls'
import { payload } from '@/platform/http'
import { hit, release } from '@/platform/security/rateLimit'
import { recipientChatIds } from '@/platform/telegram/notify'
import { telegramApi } from '@/platform/telegram/send'
import { githubRepo, verifiedPull } from './github'
import { activeJobs, recoverLaunch, syncJob } from './queue'

type Job = Awaited<ReturnType<typeof activeJobs>>[number]
type Check = { name: string; conclusion: string | null; app?: { slug?: string } }
export const requiredChecks = ['Frontières, types et tests unitaires', 'Build et parcours essentiels']

export function ciState(checks: Check[]) {
  const values = requiredChecks.map((name) =>
    checks.find((c) => c.name === name && c.app?.slug === 'github-actions')?.conclusion,
  )
  if (values.some((v) => v && v !== 'success')) return 'failed'
  return values.every((v) => v === 'success') ? 'ready' : 'pending'
}

// Les contrôles et les déploiements sont publics sur MyDalil/webapp. Le jeton limité aux issues
// ne donne pas forcément accès aux checks. Ne suivre ni redirection, ni lien fourni par une IA.
async function readGitHub<T>(path: string): Promise<T> {
  const repo = githubRepo()
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Dépôt invalide')
  const response = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(6000),
    headers: { accept: 'application/vnd.github+json' },
  })
  if (!response.ok) throw new Error('GitHub indisponible')
  return response.json()
}

async function previewState(sha: string) {
  type Deployment = { id: number; sha: string; environment: string; creator?: { login: string } }
  const deployments = await readGitHub<Deployment[]>(`deployments?sha=${sha}&environment=Preview&per_page=10`)
  const match = deployments.find((d) => d.sha === sha && d.environment === 'Preview' && d.creator?.login === 'vercel[bot]')
  if (!match || !Number.isSafeInteger(match.id)) return 'pending'
  const [status] = await readGitHub<{ state: string; creator?: { login: string } }[]>(`deployments/${match.id}/statuses?per_page=1`)
  if (status?.creator?.login !== 'vercel[bot]') return 'pending'
  if (status.state === 'success') return 'ready'
  return ['error', 'failure'].includes(status.state) ? 'failed' : 'pending'
}

const admin = 'https://www.mydalil.com/admin/collections/demandes-dev/'
const notice = (code: string, text: string, link: string) => ({ code, text, link })
type Notice = ReturnType<typeof notice>

export async function inspectJob(job: Job, now = Date.now()): Promise<Notice | null> {
  const stale = now - Date.parse(job.updatedAt) >= 60 * 60 * 1000
  const link = admin + job.id
  if (job.statut === 'proposee') {
    if (job.attenteMac) {
      return stale ? notice('attente-mac', 'Demande validée, en attente du relais Mac. Vérifiez Codex et la connexion de développement avec /acces.', link) : null
    }
    const { doc } = await recoverLaunch(job.id)
    return doc.statut === 'proposee' && stale
      ? notice('issue', 'Création du ticket incertaine. Vérifiez GitHub avant toute reprise.', link) : null
  }
  if (job.statut === 'a-coder') {
    return stale ? notice('prise', 'Aucun agent n’a pris la demande depuis une heure. Vérifiez que le Mac est allumé et la connexion de développement active avec /acces.', link) : null
  }
  const doc = job.statut === 'terminee' ? job : await syncJob(job.id)
  if (!doc.prUrl || !doc.issue) {
    if (doc.blocage) {
      const raisons: Record<string, string> = {
        agent: 'Agent interrompu', tests: 'Tests locaux en échec', acces: 'Accès indisponible',
        annulation: 'Traitement annulé', timeout: 'Durée du traitement dépassée',
      }
      return notice('agent-' + doc.blocage, (raisons[doc.blocage] ?? 'Traitement bloqué') + '. Vérifiez la branche puis demandez à MyDalil de reprendre cette tentative.', link)
    }
    return stale ? notice('silence', 'Aucune proposition de code après une heure. Vérifiez le travail de l’agent et sa branche avant de reprendre.', link) : null
  }
  const pr = await verifiedPull({ id: job.id, issue: doc.issue }, doc.prUrl)
  if (!pr) return notice('verification', 'Proposition de code non vérifiable. Vérifiez le lien, la branche et l’accès à GitHub.', link)
  const url = pr.html_url
  if (!pr.merged_at && pr.state !== 'open') return notice('fermee', 'Proposition fermée sans fusion. Décidez de sa réouverture.', url)
  const sha = pr.merged_at ? pr.merge_commit_sha : pr.head.sha
  if (!sha || !/^[0-9a-f]{40}$/.test(sha)) throw new Error('Révision non vérifiable')
  if (pr.merged_at) {
    const state = await previewState(sha)
    if (state === 'ready') return notice('preview-' + sha, 'Version de test déployée. Vérifiez le parcours avant de décider de la mise en ligne.\n' + url, 'https://preview.mydalil.com')
    if (state === 'failed') return notice('vercel-' + sha, 'Échec du déploiement de test. Vérifiez les journaux Vercel avant toute promotion.', url)
    return now - Date.parse(pr.merged_at) >= 3600000 ? notice('attente-' + sha, 'Déploiement de test non confirmé. Vérifiez Vercel avant de valider.', url) : null
  }
  const checks = await readGitHub<{ check_runs: Check[] }>(`commits/${sha}/check-runs?filter=latest&per_page=100`)
  const state = ciState(checks.check_runs)
  if (state === 'ready') return notice('revue-' + sha, 'Les deux contrôles ont réussi. Relisez la proposition avant de la fusionner vers Preview.', url)
  if (state === 'failed') return notice('tests-' + sha, 'Contrôles en échec ou interrompus. Ouvrez le détail et corrigez la même branche.', url + '/checks')
  return stale ? notice('ci-' + sha, 'Contrôles incomplets. Vérifiez les tâches GitHub avant de poursuivre.', url + '/checks') : null
}

// Un envoi par destinataire et par transition. Seul un échec explicite libère la réservation.
async function alert(id: number, attempt: number, event: Notice) {
  const p = await payload()
  const controls = await getControls(p)
  if (controls.killSwitch === 'cut' || controls.telegramEnabled === false) return { sent: 0, failed: false }
  const chats = await recipientChatIds(p, controls)
  if (!chats.length) throw new Error('Aucun destinataire Telegram')
  let sent = 0, failed = false
  for (const chat_id of chats) {
    const key = `${id}:${attempt}:${event.code}:${chat_id}`
    if (await hit('dev-alerte', key, 1, 8 * 86400)) continue
    const response = await telegramApi('sendMessage', {
      chat_id, disable_web_page_preview: true, text: `MyDalil · Demande n° ${id} · tentative ${attempt}\n${event.text}\n${event.link}`,
    })
    if (!response.ok) {
      await release('dev-alerte', key)
      failed = true
    } else sent++
  }
  return { sent, failed }
}

export async function monitorJobs() {
  const jobs = await activeJobs()
  let alertes = 0, erreurs = 0
  for (const job of jobs) {
    const event = await inspectJob(job).catch(() => notice('github', 'Suivi GitHub indisponible. Vérifiez les accès avant de reprendre la demande.', admin + job.id))
    if (event) {
      try {
        const { sent, failed } = await alert(job.id, job.tentativeDev, event)
        alertes += sent
        if (failed) erreurs++
      } catch {
        erreurs++
      }
    }
  }
  return { demandes: jobs.length, alertes, erreurs }
}

export const deliveryAction: ActionDef = {
  name: 'suivre_livraisons_dev',
  title: 'Vérifier les livraisons',
  description: 'Vérifie les demandes approuvées, leurs contrôles et leur déploiement de test. Signale les blocages et les décisions à prendre sur Telegram.',
  module: 'platform', access: 'admin', readOnly: false, input: { type: 'object', properties: {} },
  async run() {
    const result = await monitorJobs()
    return { ...result, ok: !result.erreurs, summary: `${result.demandes} demandes suivies, ${result.alertes} alertes envoyées, ${result.erreurs} erreurs.` }
  },
}
