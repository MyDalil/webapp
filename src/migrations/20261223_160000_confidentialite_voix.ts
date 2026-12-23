import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres'

/**
 * Page « Confidentialité » (23 déc. 2026) : la dictée passe désormais par un service de transcription ; la phrase « jamais votre
 * voix » n’est plus vraie. Une seule phrase change, dans la page publiée et sa dernière version ; `down` la remet.
 */
const OLD = "La dictée utilise la reconnaissance vocale de votre navigateur (Google sur Chrome, Apple sur Safari et iPhone) : DALIL ne reçoit que le texte obtenu, jamais votre voix."
const NEW = "La dictée écrit ce que vous dites pendant que vous parlez. Votre voix passe par DALIL, qui la transmet à un service de transcription, OpenAI (États-Unis), le temps d’écrire le texte : DALIL ne garde pas l’enregistrement. Si ce service ne répond pas, la reconnaissance vocale de votre navigateur prend la suite (Google sur Chrome, Apple sur Safari et iPhone)."

async function swap(db: MigrateUpArgs['db'], from: string, to: string) {
  await db.execute(sql`UPDATE pages SET contenu = replace(contenu::text, ${from}, ${to})::jsonb WHERE route = '/confidentialite'`)
  await db.execute(sql`UPDATE _pages_v SET version_contenu = replace(version_contenu::text, ${from}, ${to})::jsonb WHERE version_route = '/confidentialite' AND latest`)
}
export const up = ({ db }: MigrateUpArgs): Promise<void> => swap(db, OLD, NEW)
export const down = ({ db }: MigrateDownArgs): Promise<void> => swap(db, NEW, OLD)
