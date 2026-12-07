import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_operations_statut" AS ENUM('a_confirmer', 'en_cours', 'faite', 'echouee');
  CREATE TABLE "operations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"titre" varchar NOT NULL,
  	"action" varchar NOT NULL,
  	"entree" jsonb NOT NULL,
  	"statut" "enum_operations_statut" DEFAULT 'a_confirmer' NOT NULL,
  	"canal" varchar,
  	"expire_le" timestamp(3) with time zone NOT NULL,
  	"demande_par_id" integer,
  	"confirme_par_id" integer,
  	"resultat" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "practitioners" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "providers" ADD COLUMN "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "operations_id" integer;
  ALTER TABLE "operations" ADD CONSTRAINT "operations_demande_par_id_users_id_fk" FOREIGN KEY ("demande_par_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "operations" ADD CONSTRAINT "operations_confirme_par_id_users_id_fk" FOREIGN KEY ("confirme_par_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "operations_action_idx" ON "operations" USING btree ("action");
  CREATE INDEX "operations_statut_idx" ON "operations" USING btree ("statut");
  CREATE INDEX "operations_demande_par_idx" ON "operations" USING btree ("demande_par_id");
  CREATE INDEX "operations_confirme_par_idx" ON "operations" USING btree ("confirme_par_id");
  CREATE INDEX "operations_updated_at_idx" ON "operations" USING btree ("updated_at");
  CREATE INDEX "operations_created_at_idx" ON "operations" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_operations_fk" FOREIGN KEY ("operations_id") REFERENCES "public"."operations"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "practitioners_deleted_at_idx" ON "practitioners" USING btree ("deleted_at");
  CREATE INDEX "providers_deleted_at_idx" ON "providers" USING btree ("deleted_at");
  CREATE INDEX "payload_locked_documents_rels_operations_id_idx" ON "payload_locked_documents_rels" USING btree ("operations_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "operations" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "operations" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_operations_fk";
  
  DROP INDEX "practitioners_deleted_at_idx";
  DROP INDEX "providers_deleted_at_idx";
  DROP INDEX "payload_locked_documents_rels_operations_id_idx";
  ALTER TABLE "practitioners" DROP COLUMN "deleted_at";
  ALTER TABLE "providers" DROP COLUMN "deleted_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "operations_id";
  DROP TYPE "public"."enum_operations_statut";`)
}
