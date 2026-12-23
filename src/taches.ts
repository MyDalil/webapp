import 'server-only'
import { purgeContributionPhotos } from '@/modules/messages'
import { publishDue, sendDueCampaigns, sendDueReminders } from '@/modules/communication'
import { monthlyFinance } from '@/platform/finance/actions'
import { annoncesTaxonomyRows, dailyClassifiedTasks, reindexClassifieds } from '@/modules/annonces'
import { annuaireTaxonomyRows, importFreePhotos, reindexPlaces } from '@/modules/annuaire'
import { purgeDemoAppointments, purgeOldAppointments, reindexPractitioners, santeTaxonomyRows, sendReminders } from '@/modules/sante'
import { dailyServicesTasks, reindexProviders, servicesTaxonomyRows } from '@/modules/services'
import { reindexProcedures, reindexRepresentations } from '@/modules/contenus'
import { purgeMisses } from '@/modules/recherche'
import { dailyFigures, weeklyReport } from '@/modules/pilotage'
import { expireSponsorships, expireSubscriptions } from '@/modules/pros'
import { payload } from '@/platform/http'
import { rebuildIndex } from '@/platform/search/rebuild'
import { purgeRateLimits } from '@/platform/security/rateLimit'
import { dailyBackup } from '@/platform/backup/run'
import { watchNeonQuota } from '@/platform/ops/neonQuota'
import { purgeTrash } from '@/platform/trash'
import { pluginEnabled } from '@/platform/plugins'
import { aiConfigured } from '@/platform/ai/claude'
import { translateMissing, type BackfillReport } from '@/platform/i18n/backfill'
import { algiersDay, runTask, type TaskOutcome } from '@/platform/tasks/run'
import { runEach } from '@/platform/tasks/runEach'
import type { ActionDef } from '@/platform/actions/types'

/**
 * Tâches du site (4 déc. 2026, fonctionnement « à la demande », décision de Rad) : la base dort quand personne ne
 * s'en sert. Trois familles (sauvegarde chaque dimanche depuis le 22 déc. 2026, décision de Rad : pas de copie quotidienne
 * avant le lancement) :
 * - QUOTIDIEN : seulement les engagements datés envers les utilisateurs (rappels de rendez-vous de la veille,
 *   publications du canal à échéance, fins d'abonnements et de sponsorisations, clôtures d'annonces et de missions).
 *   Une passe courte par jour (quelques minutes de calcul Neon).
 * - HEBDOMADAIRE (dimanche nuit) : sauvegarde, ménages, et rapport de la semaine (envoyé seulement s'il s'est passé
 *   quelque chose ; à la demande : « Qu'est-ce qui s'est passé sur notre site ? » ou /semaine).
 * - À LA DEMANDE (action `lancer_tache`, bouton signé) : traductions manquantes, photos libres, reconstruction de
 *   l'index de recherche, sauvegarde immédiate. Plus aucune passe planifiée pour elles.
 */
type Task = { titre: string; run: (opts?: { day?: string }) => Promise<TaskOutcome> }

export const TASKS: Record<string, Task> = {
  'rappels-rendez-vous': { titre: 'Rappels de rendez-vous', run: () => runTask('rappels-rendez-vous', sendReminders, { failed: (r) => ((r as { failed?: number }).failed ? `${(r as { failed: number }).failed} rappel(s) non acceptés par le fournisseur` : null) }) },
  'chiffres-du-jour': { titre: 'Chiffres du jour (Telegram)', run: async () => runTask('chiffres-du-jour', async () => dailyFigures(await payload())) },
  'rappels-equipe': { titre: 'Rappels de l’équipe (Telegram)', run: () => runTask('rappels-equipe', async () => sendDueReminders(await payload())) },
  'campagnes-programmees': { titre: 'Campagnes newsletter programmées', run: () => runTask('campagnes-programmees', async () => sendDueCampaigns(await payload())) },
  'finance-mensuelle': { titre: 'Coûts du mois et rapport financier (le 1er)', run: () => runTask('finance-mensuelle', async () => monthlyFinance(await payload())) },
  'canal-telegram': { titre: 'Publications du canal à échéance', run: () => runTask('canal-telegram', async () => publishDue(await payload())) },
  'sponsorisations-expirees': { titre: 'Fins de sponsorisation', run: () => runTask('sponsorisations-expirees', () => expireSponsorships()) },
  abonnements: { titre: 'Fins et rappels d’abonnement', run: () => runTask('abonnements', () => expireSubscriptions()) },
  annonces: { titre: 'Clôture des annonces', run: () => runTask('annonces', dailyClassifiedTasks) },
  services: { titre: 'Suivi des missions', run: () => runTask('services', dailyServicesTasks) },
  'veille-neon': { titre: 'Veille des quotas gratuits Neon (décision sur Telegram si coupure prévue)', run: () => runTask('veille-neon', () => watchNeonQuota(), { failed: (r) => ((r as { erreurs?: string[] }).erreurs?.length ? `lecture Neon impossible : ${(r as { erreurs: string[] }).erreurs.join(' ; ')}` : null) }) },
  sauvegarde: { titre: 'Sauvegarde de la base', run: (opts) => runTask('sauvegarde', dailyBackup, { ...opts, failed: (r) => ((r as { ignoree?: string }).ignoree ? `sauvegarde non faite : ${(r as { ignoree: string }).ignoree}` : null) }) },
  'rendez-vous-demo': { titre: 'Ménage des rendez-vous de démonstration', run: () => runTask('rendez-vous-demo', purgeDemoAppointments) },
  'rendez-vous-anciens': { titre: 'Effacement des rendez-vous de plus de 12 mois', run: () => runTask('rendez-vous-anciens', purgeOldAppointments) },
  'photos-proposees': { titre: 'Ménage des photos proposées', run: () => runTask('photos-proposees', purgeContributionPhotos) },
  'limites-de-debit': { titre: 'Ménage des limites de débit', run: () => runTask('limites-de-debit', purgeRateLimits) },
  corbeille: { titre: 'Vidage de la corbeille (30 jours)', run: () => runTask('corbeille', async () => purgeTrash(await payload())) },
  'rapport-semaine': { titre: 'Rapport de la semaine (si activité)', run: () => runTask('rapport-semaine', async () => weeklyReport(await payload())) },
  'recherches-sans-resultat': { titre: 'Ménage des recherches sans résultat', run: () => runTask('recherches-sans-resultat', async () => purgeMisses(await payload())) },
  'index-recherche': {
    titre: 'Reconstruction de l’index de recherche',
    run: () =>
      runTask('index-recherche', async () =>
        rebuildIndex(await payload(), [...annuaireTaxonomyRows(), ...santeTaxonomyRows(), ...servicesTaxonomyRows(), ...annoncesTaxonomyRows()], { adresses: reindexPlaces, praticiens: reindexPractitioners, prestataires: reindexProviders, annonces: reindexClassifieds, demarches: reindexProcedures, consulats: reindexRepresentations }),
      ),
  },
  traductions: {
    titre: 'Traductions manquantes',
    run: () =>
      aiConfigured()
        ? runTask('traductions-manquantes', async () => translateMissing(await payload(), { budgetMs: 90_000 }), { failed: (r) => ((r as BackfillReport).arret === 'echec-ia' ? 'traduction interrompue : échec de l’IA' : null) })
        : Promise.resolve<TaskOutcome>({ status: 'skipped', reason: 'clé IA absente' }),
  },
  'photos-libres': {
    titre: 'Photos libres des lieux',
    run: () =>
      runTask('photos-libres', async () => importFreePhotos(await payload(), { budgetMs: 60_000 }), {
        failed: (r) => {
          const x = r as { importees: number; reutilisees: number; erreurs: number; arret?: string }
          if (x.arret === 'limite-de-la-source' && x.importees + x.reutilisees === 0) return 'source Wikimedia indisponible ou accès refusé'
          return x.erreurs > 0 && x.importees + x.reutilisees === 0 ? 'aucune photo copiée (erreurs)' : null
        },
      }),
  },
}

export const DAILY = ['rappels-rendez-vous', 'rappels-equipe', 'canal-telegram', 'campagnes-programmees', 'finance-mensuelle', 'sponsorisations-expirees', 'abonnements', 'annonces', 'services', 'veille-neon', 'chiffres-du-jour'] as const
export const WEEKLY = ['sauvegarde', 'rendez-vous-demo', 'rendez-vous-anciens', 'photos-proposees', 'limites-de-debit', 'corbeille', 'recherches-sans-resultat', 'rapport-semaine'] as const
export const ON_DEMAND = ['index-recherche', 'traductions', 'photos-libres', 'sauvegarde', 'veille-neon'] as const

/** Exécute des tâches : isolées, un échec réessayé une fois (15 s plus tard la nuit). Voir `platform/tasks/runEach.ts`. */
export function runTasks(names: readonly string[], opts: { retryDelayMs?: number } = {}) {
  return runEach(
    names.filter((n) => n !== 'canal-telegram' || pluginEnabled('communication')),
    (n) => TASKS[n]?.run() ?? null,
    { retryDelayMs: opts.retryDelayMs ?? 15_000 },
  )
}

/** À la demande : un administrateur lance une tâche (bouton ou lien signé depuis Telegram, WhatsApp ou une IA). */
export const taskActions: ActionDef<{ tache: string }>[] = [
  {
    name: 'lancer_tache',
    title: 'Lancer une tâche',
    description: `Administrateur, après confirmation : lance une tâche — ${ON_DEMAND.map((n) => `${n} (${TASKS[n].titre})`).join(', ')} ; ou relance une tâche de la nuit en échec (${[...DAILY, ...WEEKLY].join(', ')}).`,
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', properties: { tache: { type: 'string', enum: [...new Set([...ON_DEMAND, ...DAILY, ...WEEKLY])] } }, required: ['tache'] },
    async run(input) {
      // Sauvegarde demandée à la main : toujours faite, même si celle de la nuit a déjà réussi (avant une mise en ligne, par exemple).
      const o =
        input.tache === 'sauvegarde'
          ? await TASKS.sauvegarde.run({ day: `${algiersDay()} ${new Date().toISOString().slice(11, 16)}` })
          : (await runTasks([input.tache], { retryDelayMs: 0 })).taches[input.tache]
      return { summary: `${TASKS[input.tache]?.titre ?? input.tache} : ${o?.status === 'succeeded' ? 'terminée' : o?.status === 'skipped' ? `ignorée${o.reason ? ` (${o.reason})` : ''}` : `échec${o?.error ? ` — ${o.error}` : ''}`}`, resultat: o?.result ?? null }
    },
  },
]
