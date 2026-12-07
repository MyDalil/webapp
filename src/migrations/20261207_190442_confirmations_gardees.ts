import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_confirmations_statut" AS ENUM('attente', 'faite', 'echec');
  CREATE TABLE "confirmations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"titre" varchar NOT NULL,
  	"action" varchar NOT NULL,
  	"entree" jsonb NOT NULL,
  	"demande_par_id" integer,
  	"statut" "enum_confirmations_statut" DEFAULT 'attente' NOT NULL,
  	"resultat" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "confirmations_id" integer;
  ALTER TABLE "confirmations" ADD CONSTRAINT "confirmations_demande_par_id_users_id_fk" FOREIGN KEY ("demande_par_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "confirmations_action_idx" ON "confirmations" USING btree ("action");
  CREATE INDEX "confirmations_demande_par_idx" ON "confirmations" USING btree ("demande_par_id");
  CREATE INDEX "confirmations_statut_idx" ON "confirmations" USING btree ("statut");
  CREATE INDEX "confirmations_updated_at_idx" ON "confirmations" USING btree ("updated_at");
  CREATE INDEX "confirmations_created_at_idx" ON "confirmations" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_confirmations_fk" FOREIGN KEY ("confirmations_id") REFERENCES "public"."confirmations"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_confirmations_id_idx" ON "payload_locked_documents_rels" USING btree ("confirmations_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "confirmations" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "confirmations" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_confirmations_fk";
  
  DROP INDEX "payload_locked_documents_rels_confirmations_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "confirmations_id";
  DROP TYPE "public"."enum_confirmations_statut";`)
}
