import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_signalements_statut" AS ENUM('brouillon', 'publie', 'repondu', 'rejete');
  CREATE TYPE "public"."enum_work_threads_status" AS ENUM('open', 'done');
  CREATE TABLE "signalements_champs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"champ" varchar,
  	"ancienne_valeur" varchar,
  	"nouvelle_valeur" varchar
  );
  
  CREATE TABLE "signalements" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"resume" varchar,
  	"place_id" integer NOT NULL,
  	"statut" "enum_signalements_statut" DEFAULT 'brouillon' NOT NULL,
  	"texte" varchar,
  	"email_signaleur" varchar,
  	"reponse" varchar,
  	"reponse_envoyee_at" timestamp(3) with time zone,
  	"canal" varchar,
  	"traite_par_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "work_threads_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"at" timestamp(3) with time zone,
  	"channel" varchar,
  	"kind" varchar,
  	"ref" varchar,
  	"text" varchar,
  	"link" varchar
  );
  
  CREATE TABLE "work_threads" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"title" varchar,
  	"status" "enum_work_threads_status" DEFAULT 'open',
  	"origin_channel" varchar,
  	"last_channel" varchar,
  	"memory" jsonb,
  	"pending" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "controls_notify_recipients" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"team" varchar
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "signalements_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "work_threads_id" integer;
  ALTER TABLE "controls" ADD COLUMN "morning_brief" boolean DEFAULT true;
  ALTER TABLE "signalements_champs" ADD CONSTRAINT "signalements_champs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."signalements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "signalements" ADD CONSTRAINT "signalements_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "signalements" ADD CONSTRAINT "signalements_traite_par_id_users_id_fk" FOREIGN KEY ("traite_par_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "work_threads_steps" ADD CONSTRAINT "work_threads_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."work_threads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "work_threads" ADD CONSTRAINT "work_threads_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "controls_notify_recipients" ADD CONSTRAINT "controls_notify_recipients_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "controls_notify_recipients" ADD CONSTRAINT "controls_notify_recipients_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."controls"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "signalements_champs_order_idx" ON "signalements_champs" USING btree ("_order");
  CREATE INDEX "signalements_champs_parent_id_idx" ON "signalements_champs" USING btree ("_parent_id");
  CREATE INDEX "signalements_place_idx" ON "signalements" USING btree ("place_id");
  CREATE INDEX "signalements_statut_idx" ON "signalements" USING btree ("statut");
  CREATE INDEX "signalements_traite_par_idx" ON "signalements" USING btree ("traite_par_id");
  CREATE INDEX "signalements_updated_at_idx" ON "signalements" USING btree ("updated_at");
  CREATE INDEX "signalements_created_at_idx" ON "signalements" USING btree ("created_at");
  CREATE INDEX "work_threads_steps_order_idx" ON "work_threads_steps" USING btree ("_order");
  CREATE INDEX "work_threads_steps_parent_id_idx" ON "work_threads_steps" USING btree ("_parent_id");
  CREATE INDEX "work_threads_user_idx" ON "work_threads" USING btree ("user_id");
  CREATE INDEX "work_threads_status_idx" ON "work_threads" USING btree ("status");
  CREATE INDEX "work_threads_updated_at_idx" ON "work_threads" USING btree ("updated_at");
  CREATE INDEX "work_threads_created_at_idx" ON "work_threads" USING btree ("created_at");
  CREATE INDEX "controls_notify_recipients_order_idx" ON "controls_notify_recipients" USING btree ("_order");
  CREATE INDEX "controls_notify_recipients_parent_id_idx" ON "controls_notify_recipients" USING btree ("_parent_id");
  CREATE INDEX "controls_notify_recipients_user_idx" ON "controls_notify_recipients" USING btree ("user_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_signalements_fk" FOREIGN KEY ("signalements_id") REFERENCES "public"."signalements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_work_threads_fk" FOREIGN KEY ("work_threads_id") REFERENCES "public"."work_threads"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_signalements_id_idx" ON "payload_locked_documents_rels" USING btree ("signalements_id");
  CREATE INDEX "payload_locked_documents_rels_work_threads_id_idx" ON "payload_locked_documents_rels" USING btree ("work_threads_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "signalements_champs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "signalements" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "work_threads_steps" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "work_threads" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "controls_notify_recipients" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "signalements_champs" CASCADE;
  DROP TABLE "signalements" CASCADE;
  DROP TABLE "work_threads_steps" CASCADE;
  DROP TABLE "work_threads" CASCADE;
  DROP TABLE "controls_notify_recipients" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_signalements_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_work_threads_fk";
  
  DROP INDEX "payload_locked_documents_rels_signalements_id_idx";
  DROP INDEX "payload_locked_documents_rels_work_threads_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "signalements_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "work_threads_id";
  ALTER TABLE "controls" DROP COLUMN "morning_brief";
  DROP TYPE "public"."enum_signalements_statut";
  DROP TYPE "public"."enum_work_threads_status";`)
}
