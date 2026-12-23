import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres'
import conditions from '../modules/contenus/pages/conditions-utilisation.json'
import confidentialite from '../modules/contenus/pages/confidentialite.json'
import cookies from '../modules/contenus/pages/cookies.json'

/**
 * Mise en règle (23 déc. 2026, demande de Rad) : colonnes ajoutées (rien n’est supprimé) — accord du proche sur un rendez-vous, accord sur l’hébergement hors d’Algérie,
 * déclaration et agrément sur une annonce — et trois pages légales. Une page modifiée depuis dans /admin n’est pas touchée :
 * l’empreinte du texte attendu est comparée avant l’écriture.
 */
const PAGES: [string, unknown, string[]][] = [
  ['/conditions-utilisation', conditions, ['f8b53fab86aab75e664e8c7d64eadd16']],
  ['/confidentialite', confidentialite, ['9082492532901381ab4b2edb250bf37e']],
  ['/cookies', cookies, ['f4287fb345c8ca825b6a92b26ffb714b']],
]

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "appointments" ADD COLUMN IF NOT EXISTS "proche_consent_at" timestamp(3) with time zone;
    ALTER TABLE "classifieds" ADD COLUMN IF NOT EXISTS "legal_declared_at" timestamp(3) with time zone;
    ALTER TABLE "classifieds" ADD COLUMN IF NOT EXISTS "legal_number" varchar;
    ALTER TABLE "members" ADD COLUMN IF NOT EXISTS "hosting_accepted_at" timestamp(3) with time zone;`)
  for (const [route, contenu, known] of PAGES) {
    const json = JSON.stringify(contenu)
    for (const md5 of known) {
      await db.execute(sql`UPDATE _pages_v SET version_contenu = ${json}::jsonb WHERE version_route = ${route} AND latest AND md5(version_contenu::text) = ${md5}`)
      await db.execute(sql`UPDATE pages SET contenu = ${json}::jsonb, updated_at = now() WHERE route = ${route} AND md5(contenu::text) = ${md5}`)
    }
  }
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "appointments" DROP COLUMN IF EXISTS "proche_consent_at";
    ALTER TABLE "classifieds" DROP COLUMN IF EXISTS "legal_declared_at";
    ALTER TABLE "classifieds" DROP COLUMN IF EXISTS "legal_number";
    ALTER TABLE "members" DROP COLUMN IF EXISTS "hosting_accepted_at";`)
}
