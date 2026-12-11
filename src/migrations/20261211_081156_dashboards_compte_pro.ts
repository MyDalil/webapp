import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_places_special_hours_kind" AS ENUM('ramadan', 'feries', 'evenements');
  CREATE TYPE "public"."enum__places_v_version_special_hours_kind" AS ENUM('ramadan', 'feries', 'evenements');
  CREATE TYPE "public"."enum_practitioners_special_hours_kind" AS ENUM('ramadan', 'feries', 'evenements');
  CREATE TYPE "public"."enum_providers_special_hours_kind" AS ENUM('ramadan', 'feries', 'evenements');
  CREATE TYPE "public"."enum_fiche_messages_target_collection" AS ENUM('practitioners', 'places');
  CREATE TYPE "public"."enum_fiche_messages_from" AS ENUM('member', 'pro', 'system');
  CREATE TABLE "places_special_hours" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"kind" "enum_places_special_hours_kind" DEFAULT 'ramadan',
  	"from" timestamp(3) with time zone,
  	"to" timestamp(3) with time zone,
  	"closed" boolean DEFAULT false,
  	"open" varchar,
  	"close" varchar
  );
  
  CREATE TABLE "_places_v_version_special_hours" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"kind" "enum__places_v_version_special_hours_kind" DEFAULT 'ramadan',
  	"from" timestamp(3) with time zone,
  	"to" timestamp(3) with time zone,
  	"closed" boolean DEFAULT false,
  	"open" varchar,
  	"close" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "practitioners_special_hours" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"kind" "enum_practitioners_special_hours_kind" DEFAULT 'ramadan' NOT NULL,
  	"from" timestamp(3) with time zone NOT NULL,
  	"to" timestamp(3) with time zone NOT NULL,
  	"closed" boolean DEFAULT false,
  	"open" varchar,
  	"close" varchar
  );
  
  CREATE TABLE "practitioners_motifs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"minutes" numeric DEFAULT 30 NOT NULL
  );
  
  CREATE TABLE "practitioners_consignes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "practitioners_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "practitioners_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  CREATE TABLE "providers_special_hours" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"kind" "enum_providers_special_hours_kind" DEFAULT 'ramadan' NOT NULL,
  	"from" timestamp(3) with time zone NOT NULL,
  	"to" timestamp(3) with time zone NOT NULL,
  	"closed" boolean DEFAULT false,
  	"open" varchar,
  	"close" varchar
  );
  
  CREATE TABLE "providers_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  CREATE TABLE "fiche_messages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"target_collection" "enum_fiche_messages_target_collection" NOT NULL,
  	"target_id" varchar NOT NULL,
  	"member_id" integer NOT NULL,
  	"from" "enum_fiche_messages_from" NOT NULL,
  	"read_at" timestamp(3) with time zone,
  	"body" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "places" ADD COLUMN "messaging_enabled" boolean DEFAULT false;
  ALTER TABLE "_places_v" ADD COLUMN "version_messaging_enabled" boolean DEFAULT false;
  ALTER TABLE "practitioners" ADD COLUMN "accepts_patient_requests" boolean DEFAULT false;
  ALTER TABLE "appointments" ADD COLUMN "motif" varchar;
  ALTER TABLE "appointments" ADD COLUMN "for_name" varchar;
  ALTER TABLE "appointments" ADD COLUMN "waitlist" boolean DEFAULT false;
  ALTER TABLE "appointments" ADD COLUMN "waitlist_notified_at" timestamp(3) with time zone;
  ALTER TABLE "providers" ADD COLUMN "messaging_enabled" boolean DEFAULT true;
  ALTER TABLE "members" ADD COLUMN "photo_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "fiche_messages_id" integer;
  ALTER TABLE "pricing" ADD COLUMN "photo_quota_gratuit" numeric DEFAULT 1;
  ALTER TABLE "pricing" ADD COLUMN "photo_quota_pro" numeric;
  ALTER TABLE "pricing" ADD COLUMN "photo_quota_premium" numeric;
  ALTER TABLE "places_special_hours" ADD CONSTRAINT "places_special_hours_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_places_v_version_special_hours" ADD CONSTRAINT "_places_v_version_special_hours_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_places_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "practitioners_special_hours" ADD CONSTRAINT "practitioners_special_hours_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."practitioners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "practitioners_motifs" ADD CONSTRAINT "practitioners_motifs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."practitioners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "practitioners_consignes" ADD CONSTRAINT "practitioners_consignes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."practitioners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "practitioners_texts" ADD CONSTRAINT "practitioners_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."practitioners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "practitioners_rels" ADD CONSTRAINT "practitioners_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."practitioners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "practitioners_rels" ADD CONSTRAINT "practitioners_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "providers_special_hours" ADD CONSTRAINT "providers_special_hours_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."providers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "providers_rels" ADD CONSTRAINT "providers_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."providers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "providers_rels" ADD CONSTRAINT "providers_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "fiche_messages" ADD CONSTRAINT "fiche_messages_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "places_special_hours_order_idx" ON "places_special_hours" USING btree ("_order");
  CREATE INDEX "places_special_hours_parent_id_idx" ON "places_special_hours" USING btree ("_parent_id");
  CREATE INDEX "_places_v_version_special_hours_order_idx" ON "_places_v_version_special_hours" USING btree ("_order");
  CREATE INDEX "_places_v_version_special_hours_parent_id_idx" ON "_places_v_version_special_hours" USING btree ("_parent_id");
  CREATE INDEX "practitioners_special_hours_order_idx" ON "practitioners_special_hours" USING btree ("_order");
  CREATE INDEX "practitioners_special_hours_parent_id_idx" ON "practitioners_special_hours" USING btree ("_parent_id");
  CREATE INDEX "practitioners_motifs_order_idx" ON "practitioners_motifs" USING btree ("_order");
  CREATE INDEX "practitioners_motifs_parent_id_idx" ON "practitioners_motifs" USING btree ("_parent_id");
  CREATE INDEX "practitioners_consignes_order_idx" ON "practitioners_consignes" USING btree ("_order");
  CREATE INDEX "practitioners_consignes_parent_id_idx" ON "practitioners_consignes" USING btree ("_parent_id");
  CREATE INDEX "practitioners_texts_order_parent" ON "practitioners_texts" USING btree ("order","parent_id");
  CREATE INDEX "practitioners_rels_order_idx" ON "practitioners_rels" USING btree ("order");
  CREATE INDEX "practitioners_rels_parent_idx" ON "practitioners_rels" USING btree ("parent_id");
  CREATE INDEX "practitioners_rels_path_idx" ON "practitioners_rels" USING btree ("path");
  CREATE INDEX "practitioners_rels_media_id_idx" ON "practitioners_rels" USING btree ("media_id");
  CREATE INDEX "providers_special_hours_order_idx" ON "providers_special_hours" USING btree ("_order");
  CREATE INDEX "providers_special_hours_parent_id_idx" ON "providers_special_hours" USING btree ("_parent_id");
  CREATE INDEX "providers_rels_order_idx" ON "providers_rels" USING btree ("order");
  CREATE INDEX "providers_rels_parent_idx" ON "providers_rels" USING btree ("parent_id");
  CREATE INDEX "providers_rels_path_idx" ON "providers_rels" USING btree ("path");
  CREATE INDEX "providers_rels_media_id_idx" ON "providers_rels" USING btree ("media_id");
  CREATE INDEX "fiche_messages_target_collection_idx" ON "fiche_messages" USING btree ("target_collection");
  CREATE INDEX "fiche_messages_target_id_idx" ON "fiche_messages" USING btree ("target_id");
  CREATE INDEX "fiche_messages_member_idx" ON "fiche_messages" USING btree ("member_id");
  CREATE INDEX "fiche_messages_updated_at_idx" ON "fiche_messages" USING btree ("updated_at");
  CREATE INDEX "fiche_messages_created_at_idx" ON "fiche_messages" USING btree ("created_at");
  ALTER TABLE "members" ADD CONSTRAINT "members_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_fiche_messages_fk" FOREIGN KEY ("fiche_messages_id") REFERENCES "public"."fiche_messages"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "appointments_waitlist_idx" ON "appointments" USING btree ("waitlist");
  CREATE INDEX "members_photo_idx" ON "members" USING btree ("photo_id");
  CREATE INDEX "payload_locked_documents_rels_fiche_messages_id_idx" ON "payload_locked_documents_rels" USING btree ("fiche_messages_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "places_special_hours" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_places_v_version_special_hours" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "practitioners_special_hours" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "practitioners_motifs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "practitioners_consignes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "practitioners_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "practitioners_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "providers_special_hours" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "providers_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "fiche_messages" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "places_special_hours" CASCADE;
  DROP TABLE "_places_v_version_special_hours" CASCADE;
  DROP TABLE "practitioners_special_hours" CASCADE;
  DROP TABLE "practitioners_motifs" CASCADE;
  DROP TABLE "practitioners_consignes" CASCADE;
  DROP TABLE "practitioners_texts" CASCADE;
  DROP TABLE "practitioners_rels" CASCADE;
  DROP TABLE "providers_special_hours" CASCADE;
  DROP TABLE "providers_rels" CASCADE;
  DROP TABLE "fiche_messages" CASCADE;
  ALTER TABLE "members" DROP CONSTRAINT "members_photo_id_media_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_fiche_messages_fk";
  
  DROP INDEX "appointments_waitlist_idx";
  DROP INDEX "members_photo_idx";
  DROP INDEX "payload_locked_documents_rels_fiche_messages_id_idx";
  ALTER TABLE "places" DROP COLUMN "messaging_enabled";
  ALTER TABLE "_places_v" DROP COLUMN "version_messaging_enabled";
  ALTER TABLE "practitioners" DROP COLUMN "accepts_patient_requests";
  ALTER TABLE "appointments" DROP COLUMN "motif";
  ALTER TABLE "appointments" DROP COLUMN "for_name";
  ALTER TABLE "appointments" DROP COLUMN "waitlist";
  ALTER TABLE "appointments" DROP COLUMN "waitlist_notified_at";
  ALTER TABLE "providers" DROP COLUMN "messaging_enabled";
  ALTER TABLE "members" DROP COLUMN "photo_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "fiche_messages_id";
  ALTER TABLE "pricing" DROP COLUMN "photo_quota_gratuit";
  ALTER TABLE "pricing" DROP COLUMN "photo_quota_pro";
  ALTER TABLE "pricing" DROP COLUMN "photo_quota_premium";
  DROP TYPE "public"."enum_places_special_hours_kind";
  DROP TYPE "public"."enum__places_v_version_special_hours_kind";
  DROP TYPE "public"."enum_practitioners_special_hours_kind";
  DROP TYPE "public"."enum_providers_special_hours_kind";
  DROP TYPE "public"."enum_fiche_messages_target_collection";
  DROP TYPE "public"."enum_fiche_messages_from";`)
}
