import { createHash } from 'crypto'
import path from 'path'
import { fileURLToPath } from 'url'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { ar } from '@payloadcms/translations/languages/ar'
import { en } from '@payloadcms/translations/languages/en'
import { fr } from '@payloadcms/translations/languages/fr'
import { resendAdapter } from '@payloadcms/email-resend'
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'
import sharp from 'sharp'
import { buildConfig } from 'payload'
import { attachDatabasePool } from '@vercel/functions'
import { arrangeCollections, arrangeGlobals } from './adminNav'

import { Users } from '@/platform/auth/Users'
import { Media } from '@/platform/storage/Media'
import { AiUsage } from '@/platform/ai/AiUsage'
import { ErrorLogs } from '@/platform/monitoring/ErrorLogs'
import { AuditLog } from '@/platform/audit/AuditLog'
import { TaskRuns } from '@/platform/tasks/TaskRuns'
import { EmailDeliveries } from '@/platform/mailing/EmailDeliveries'
import { auditPlugin } from '@/platform/audit/audit'
import { Controls } from '@/platform/controls/Controls'
import { Translations } from '@/platform/i18n/Translations'
import { MetricsDaily } from '@/platform/metrics/Metrics'
import { WorkThreads } from '@/platform/threads/WorkThreads'
import { SavoirFaire } from '@/platform/savoir/SavoirFaire'
import { Confirmations } from '@/platform/confirmations/Confirmations'
import { Depenses } from '@/platform/finance/Depenses'
import { DemandesDev } from '@/platform/dev/DemandesDev'
import { ReferenceData } from '@/platform/data/ReferenceData'
import { AccompagnementRequests, AccompagnementSettings, Packs } from '@/modules/accompagnement/collections'
import { ClassifiedMessages, Classifieds } from '@/modules/annonces/collections'
import { Events, FeaturedDestination, Places, Signalements } from '@/modules/annuaire/collections'
import { ContributionPhotos, FicheMessages, Submissions } from '@/modules/messages/collections'
import { BotSessions, Campaigns, Reminders, Subscribers, TelegramPosts } from '@/modules/communication/collections'
import { Members, VisitorSessions } from '@/modules/membres/collections'
import { Faqs, Moments, Pages, Platforms, Procedures, Representations } from '@/modules/contenus/collections'
import { ClaimDocuments, Claims, Leads, Payments, Pricing, Sponsorships, Subscriptions } from '@/modules/pros/collections'
import { Appointments, Practitioners } from '@/modules/sante/collections'
import { MissionMessages, Missions, ProviderDocuments, ProviderReviews, Providers } from '@/modules/services/collections'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

/**
 * Base DALIL : intégration Neon du compte Vercel DALIL (préfixe DALIL_).
 * `DALIL_OWN_DATABASE_URL` passe devant (7 déc. 2026, Rad) : base Neon du compte personnel, posée pour la seule
 * branche Vercel `preview` ; l’intégration Neon écrase sinon `DALIL_DATABASE_URL`. Production : non définie.
 */
const databaseUrl = process.env.DALIL_OWN_DATABASE_URL || process.env.DALIL_DATABASE_URL || process.env.DATABASE_URL || process.env.POSTGRES_URL || ''
/**
 * Connexion du pool : `sslmode=require` (URL Neon) est déjà traité comme `verify-full` par le pilote, qui l’écrit
 * en avertissement à chaque démarrage. On écrit `verify-full` : même sécurité, plus de journal inutile.
 * `databaseUrl` reste intact : le secret de secours en dépend.
 */
const poolUrl = databaseUrl.replace(/([?&]sslmode=)(require|prefer|verify-ca)\b/, '$1verify-full')

/** PAYLOAD_SECRET si défini, sinon dérivé de l’URL de base (secrète, injectée par Neon). */
const secret =
  process.env.PAYLOAD_SECRET || (databaseUrl ? createHash('sha256').update(`dalil:${databaseUrl}`).digest('hex') : '')

export default buildConfig({
  // GraphQL désactivé (audit 2026-11-02) : inutilisé par le site, schéma en échec ; une seule API publique (REST) à protéger.
  graphQL: { disable: true },
  admin: {
    user: Users.slug,
    importMap: { baseDir: path.resolve(dirname) },
    meta: { titleSuffix: ' — DALIL Admin' },
    // Logo DALIL et habillage de l’admin (pilotage/admin/admin.scss). Le cockpit (vues /cockpit/*) est supprimé le 5 déc. 2026.
    components: {
      graphics: { Icon: '@/modules/pilotage/admin/Brand#DalilIcon', Logo: '@/modules/pilotage/admin/Brand#DalilLogo' },
      // Accueil de l’équipe (lot I) au-dessus du tableau de bord ; lien « Importer des adresses » sous la navigation.
      // Barre de conversation (même orchestrateur que Telegram et l’IA via MCP), puis chiffres clés et conseils.
      beforeDashboard: ['@/platform/shell/admin/BarreConversation#BarreConversation', '@/platform/shell/admin/AccueilEquipe#AccueilEquipe', '@/modules/pilotage/admin/TableauDeBord#TableauDeBord'],
      // Recherche de l’en-tête (⌘K), visible sur chaque page : écrans et fiches (7 déc. 2026).
      actions: ['@/platform/shell/admin/RechercheAdmin#RechercheAdmin'],
      afterNavLinks: ['@/platform/shell/admin/LiensEquipe#LiensEquipe'],
      views: {
        // Import CSV (module plateforme ops, vue du lot C2).
        importCsv: { Component: '@/platform/ops/admin/ImportCsv#ImportCsv', path: '/import' },
        controle: { Component: '@/platform/shell/admin/ControleView#ControleView', path: '/controle' },
        rubriques: { Component: '@/platform/shell/admin/RubriquesView#RubriquesView', path: '/rubriques' },
        // File unique de validation (lot K) : brouillons, revendications, abonnements, paiements, contributions.
        validation: { Component: '@/platform/shell/admin/ValidationView#ValidationView', path: '/validation' },
      },
    },
  },
  // Admin en français par défaut ; arabe (RTL) et anglais.
  i18n: { supportedLanguages: { fr, ar, en }, fallbackLanguage: 'fr' },
  // Menu rangé par catégories : carte unique dans src/adminNav.ts (7 déc. 2026).
  globals: arrangeGlobals([FeaturedDestination, Controls, AccompagnementSettings, Pricing]),
  collections: arrangeCollections([Places, Signalements, Events, Practitioners, Appointments, Providers, Missions, MissionMessages, ProviderReviews, ProviderDocuments, Classifieds, ClassifiedMessages, Packs, AccompagnementRequests, Procedures, Platforms, Representations, Faqs, Moments, Pages, Translations, Sponsorships, Payments, Subscriptions, Claims, ClaimDocuments, Leads, MetricsDaily, Media, Submissions, ContributionPhotos, FicheMessages, Subscribers, Campaigns, TelegramPosts, BotSessions, Reminders, Members, VisitorSessions, Users, AiUsage, ErrorLogs, TaskRuns, EmailDeliveries, AuditLog, WorkThreads, SavoirFaire, Confirmations, Depenses, DemandesDev, ReferenceData]),
  editor: lexicalEditor(),
  // Emails de l’admin (mot de passe oublié…) envoyés depuis salam@mydalil.com via Resend.
  ...(process.env.RESEND_API_KEY
    ? { email: resendAdapter({ defaultFromAddress: 'salam@mydalil.com', defaultFromName: 'L’Équipe MyDalil', apiKey: process.env.RESEND_API_KEY }) }
    : {}),
  secret,
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  plugins: [
    // Journal d’audit greffé sur toutes les collections et réglages (ajout seul).
    auditPlugin,
    // Photos sur Vercel Blob dès que le store est relié au projet (BLOB_READ_WRITE_TOKEN injecté par Vercel).
    vercelBlobStorage({
      enabled: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      // Lien direct du Blob public (16 déc. 2026, plan point 25) : les photos ne passent plus par une fonction serveur
      // (`/api/media/file/*`, cache « MISS » observé le 14 déc.). Lecture des photos déjà publique (`Media.access.read = anyone`).
      collections: { media: { disablePayloadAccessControl: true } },
      token: process.env.BLOB_READ_WRITE_TOKEN || '',
    }),
  ],
  // Formats des photos (vignette, carte, couverture, partage) en WebP, point focal.
  sharp,
  db: postgresAdapter({
    pool: { connectionString: poolUrl },
    migrationDir: path.resolve(dirname, 'migrations'),
    push: false,
  }),
  // Fluid Compute (16 déc. 2026, plan point 26) : connexions inactives rendues avant la mise en veille de la fonction (doc Vercel,
  // `attachDatabasePool`), pour que Neon puisse s’endormir. Sans effet hors Vercel.
  onInit: async (payload) => {
    const pool = (payload.db as unknown as { pool?: Parameters<typeof attachDatabasePool>[0] }).pool
    if (pool) attachDatabasePool(pool)
  },
})
