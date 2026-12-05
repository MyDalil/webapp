import type { MigrateDownArgs } from '@payloadcms/db-postgres'
import { deferred } from '@/platform/deferredData'

/**
 * Équipe d’agents (méthode ICM, 14 nov. 2026) : 16 rôles lus dans company/.
 * Neutralisée le 5 déc. 2026 : module des 8 agents et dossier company/ supprimés (décision de Rad).
 * Les tables sont supprimées par 20261205_225619_colonne_vertebrale, après vérification qu’aucune tâche,
 * aucun message et aucune notification n’y sont enregistrés. Sur une base neuve, rien n’est écrit.
 */
export const up = deferred('20261114_140100_agents_equipe_icm', async () => {}, { reindex: false })

export async function down(_args: MigrateDownArgs): Promise<void> {}
