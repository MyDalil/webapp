import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_rappels_statut" AS ENUM('a_envoyer', 'envoye', 'annule');
  CREATE TABLE "rappels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"texte" varchar NOT NULL,
  	"echeance" timestamp(3) with time zone NOT NULL,
  	"statut" "enum_rappels_statut" DEFAULT 'a_envoyer' NOT NULL,
  	"auteur" varchar,
  	"envoye_le" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "rappels_id" integer;
  CREATE INDEX "rappels_echeance_idx" ON "rappels" USING btree ("echeance");
  CREATE INDEX "rappels_statut_idx" ON "rappels" USING btree ("statut");
  CREATE INDEX "rappels_updated_at_idx" ON "rappels" USING btree ("updated_at");
  CREATE INDEX "rappels_created_at_idx" ON "rappels" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_rappels_fk" FOREIGN KEY ("rappels_id") REFERENCES "public"."rappels"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_rappels_id_idx" ON "payload_locked_documents_rels" USING btree ("rappels_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "rappels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "rappels" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_rappels_fk";
  
  DROP INDEX "payload_locked_documents_rels_rappels_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "rappels_id";
  DROP TYPE "public"."enum_rappels_statut";`)
}
