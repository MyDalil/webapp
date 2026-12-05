import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Commandes recentrées sur l’orchestrateur unique (5 déc. 2026) : l’arrêt général devient « Pause de l’IA » (lecture
 * seule) ou « Tout couper » ; un ancien « finir puis arrêter » devient une pause. Réglages des 8 agents supprimés.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "controls_notifications_before" CASCADE;
  DROP TABLE "controls_notifications_during" CASCADE;
  DROP TABLE "controls_notifications_after" CASCADE;
  DROP TABLE "controls_notifications_order" CASCADE;
  ALTER TABLE "controls" ALTER COLUMN "kill_switch" SET DATA TYPE text;
  ALTER TABLE "controls" ALTER COLUMN "kill_switch" SET DEFAULT 'off'::text;
  UPDATE "controls" SET "kill_switch" = 'stop' WHERE "kill_switch" = 'drain';
  DROP TYPE "public"."enum_controls_kill_switch";
  CREATE TYPE "public"."enum_controls_kill_switch" AS ENUM('off', 'stop', 'cut');
  ALTER TABLE "controls" ALTER COLUMN "kill_switch" SET DEFAULT 'off'::"public"."enum_controls_kill_switch";
  ALTER TABLE "controls" ALTER COLUMN "kill_switch" SET DATA TYPE "public"."enum_controls_kill_switch" USING "kill_switch"::"public"."enum_controls_kill_switch";
  ALTER TABLE "controls" DROP COLUMN "agents_enabled";
  ALTER TABLE "controls" DROP COLUMN "agents_monthly_budget_usd";
  DROP TYPE "public"."enum_controls_notifications_before";
  DROP TYPE "public"."enum_controls_notifications_during";
  DROP TYPE "public"."enum_controls_notifications_after";
  DROP TYPE "public"."enum_controls_notifications_order";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_controls_notifications_before" AS ENUM('admin', 'telegram_said', 'telegram_rad', 'email');
  CREATE TYPE "public"."enum_controls_notifications_during" AS ENUM('admin', 'telegram_said', 'telegram_rad', 'email');
  CREATE TYPE "public"."enum_controls_notifications_after" AS ENUM('admin', 'telegram_said', 'telegram_rad', 'email');
  CREATE TYPE "public"."enum_controls_notifications_order" AS ENUM('admin', 'telegram_said', 'telegram_rad', 'email');
  ALTER TYPE "public"."enum_controls_kill_switch" ADD VALUE 'drain' BEFORE 'stop';
  CREATE TABLE "controls_notifications_before" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_controls_notifications_before",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "controls_notifications_during" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_controls_notifications_during",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "controls_notifications_after" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_controls_notifications_after",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "controls_notifications_order" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_controls_notifications_order",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  ALTER TABLE "controls" ADD COLUMN "agents_enabled" boolean DEFAULT true;
  ALTER TABLE "controls" ADD COLUMN "agents_monthly_budget_usd" numeric;
  ALTER TABLE "controls_notifications_before" ADD CONSTRAINT "controls_notifications_before_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."controls"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "controls_notifications_during" ADD CONSTRAINT "controls_notifications_during_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."controls"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "controls_notifications_after" ADD CONSTRAINT "controls_notifications_after_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."controls"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "controls_notifications_order" ADD CONSTRAINT "controls_notifications_order_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."controls"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "controls_notifications_before_order_idx" ON "controls_notifications_before" USING btree ("order");
  CREATE INDEX "controls_notifications_before_parent_idx" ON "controls_notifications_before" USING btree ("parent_id");
  CREATE INDEX "controls_notifications_during_order_idx" ON "controls_notifications_during" USING btree ("order");
  CREATE INDEX "controls_notifications_during_parent_idx" ON "controls_notifications_during" USING btree ("parent_id");
  CREATE INDEX "controls_notifications_after_order_idx" ON "controls_notifications_after" USING btree ("order");
  CREATE INDEX "controls_notifications_after_parent_idx" ON "controls_notifications_after" USING btree ("parent_id");
  CREATE INDEX "controls_notifications_order_order_idx" ON "controls_notifications_order" USING btree ("order");
  CREATE INDEX "controls_notifications_order_parent_idx" ON "controls_notifications_order" USING btree ("parent_id");`)
}
