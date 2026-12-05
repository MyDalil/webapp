import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_savoir_faire_statut" AS ENUM('propose', 'valide', 'refuse', 'retire');
  CREATE TYPE "public"."enum_savoir_faire_portee" AS ENUM('si_pertinent', 'toujours');
  CREATE TABLE "savoir_faire" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"titre" varchar NOT NULL,
  	"quand" varchar NOT NULL,
  	"consigne" varchar NOT NULL,
  	"mots_cles" varchar,
  	"statut" "enum_savoir_faire_statut" DEFAULT 'propose' NOT NULL,
  	"portee" "enum_savoir_faire_portee" DEFAULT 'si_pertinent' NOT NULL,
  	"remplace_id" integer,
  	"propose_par" varchar,
  	"origine" varchar,
  	"valide_par_id" integer,
  	"decide_le" timestamp(3) with time zone,
  	"usages" numeric DEFAULT 0,
  	"dernier_usage" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "savoir_faire_id" integer;
  ALTER TABLE "savoir_faire" ADD CONSTRAINT "savoir_faire_remplace_id_savoir_faire_id_fk" FOREIGN KEY ("remplace_id") REFERENCES "public"."savoir_faire"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "savoir_faire" ADD CONSTRAINT "savoir_faire_valide_par_id_users_id_fk" FOREIGN KEY ("valide_par_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "savoir_faire_statut_idx" ON "savoir_faire" USING btree ("statut");
  CREATE INDEX "savoir_faire_remplace_idx" ON "savoir_faire" USING btree ("remplace_id");
  CREATE INDEX "savoir_faire_valide_par_idx" ON "savoir_faire" USING btree ("valide_par_id");
  CREATE INDEX "savoir_faire_updated_at_idx" ON "savoir_faire" USING btree ("updated_at");
  CREATE INDEX "savoir_faire_created_at_idx" ON "savoir_faire" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_savoir_faire_fk" FOREIGN KEY ("savoir_faire_id") REFERENCES "public"."savoir_faire"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_savoir_faire_id_idx" ON "payload_locked_documents_rels" USING btree ("savoir_faire_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "savoir_faire" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "savoir_faire" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_savoir_faire_fk";
  
  DROP INDEX "payload_locked_documents_rels_savoir_faire_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "savoir_faire_id";
  DROP TYPE "public"."enum_savoir_faire_statut";
  DROP TYPE "public"."enum_savoir_faire_portee";`)
}
