import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// Colonnes privées du pilote. Jamais exposées en écriture dans la collection Payload.
// Les anciennes lignes restent visibles, sans validation implicite d’un ordre historique.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE demandes_dev
      ADD COLUMN ordre_dev varchar,
      ADD COLUMN empreinte_dev varchar,
      ADD COLUMN marqueur_dev uuid,
      ADD COLUMN approbation_dev varchar,
      ADD COLUMN auteur_github bigint,
      ADD COLUMN tentative_github timestamptz,
      ADD COLUMN prise_par_compte integer,
      ADD COLUMN blocage_dev varchar,
      ADD COLUMN tentative_dev integer NOT NULL DEFAULT 1;
    CREATE UNIQUE INDEX demandes_dev_ordre_idx ON demandes_dev (ordre_dev);
    CREATE UNIQUE INDEX demandes_dev_issue_idx ON demandes_dev (issue) WHERE marqueur_dev IS NOT NULL;
    CREATE UNIQUE INDEX demandes_dev_pr_idx ON demandes_dev (pr_url) WHERE marqueur_dev IS NOT NULL;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX demandes_dev_pr_idx;
    DROP INDEX demandes_dev_issue_idx;
    DROP INDEX demandes_dev_ordre_idx;
    ALTER TABLE demandes_dev
      DROP COLUMN tentative_dev, DROP COLUMN blocage_dev, DROP COLUMN prise_par_compte, DROP COLUMN tentative_github, DROP COLUMN auteur_github,
      DROP COLUMN approbation_dev, DROP COLUMN marqueur_dev, DROP COLUMN empreinte_dev, DROP COLUMN ordre_dev;
  `)
}
