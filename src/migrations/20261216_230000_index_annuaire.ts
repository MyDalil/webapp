import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Index des listes de l’annuaire (16 déc. 2026, plan point 22).
 * Preuve (base preview, EXPLAIN ANALYZE) : secteur + wilaya triés par score = lecture complète de `places`
 * (3 770 pages, 46 899 lignes écartées, 21 ms à chaud). Deux index : secteur et catégorie, chacun avec wilaya et score.
 * Ajout seul, sans effet sur les données.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE INDEX IF NOT EXISTS "places_sector_wilaya_score_idx" ON "places" USING btree ("sector", "wilaya", "score" DESC);
  CREATE INDEX IF NOT EXISTS "places_category_wilaya_score_idx" ON "places" USING btree ("category", "wilaya", "score" DESC);`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP INDEX IF EXISTS "places_sector_wilaya_score_idx";
  DROP INDEX IF EXISTS "places_category_wilaya_score_idx";`)
}
