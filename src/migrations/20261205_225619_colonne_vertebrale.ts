import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Colonne vertébrale (5 déc. 2026) : finance (dépenses), demandes de développement, campagnes programmées et ciblées,
 * ouvertures et clics des emails, voix ; suppression du module des 8 agents (décision de Rad : rien n’a servi).
 * Garde-fou : la suppression s’arrête (erreur, rien n’est supprimé) si une tâche, un message, une notification d’agent,
 * un avis d’agent sur une annonce ou un coût IA rattaché à un agent existe. Les 16 rôles d’agents créés le
 * 14 nov. 2026 (configuration, jamais utilisés) sont supprimés avec leur table.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  DO $$
  DECLARE n bigint;
  BEGIN
    SELECT (SELECT count(*) FROM "agent_tasks") + (SELECT count(*) FROM "agent_messages") + (SELECT count(*) FROM "agent_notifications")
      + (SELECT count(*) FROM "classifieds" WHERE "agent_verdict" IS NOT NULL OR "agent_note" IS NOT NULL)
      + (SELECT count(*) FROM "ai_usage" WHERE "agent_id" IS NOT NULL) INTO n;
    IF n > 0 THEN
      RAISE EXCEPTION 'Module des agents : % ligne(s) de travail trouvée(s). Suppression annulée ; décision de Rad requise.', n;
    END IF;
  END $$;`)
  await db.execute(sql`
  DROP TABLE IF EXISTS "agent_run_lock";
   CREATE TYPE "public"."enum_campaigns_statut_envoi" AS ENUM('brouillon', 'a-valider', 'programmee', 'envoyee', 'annulee');
  CREATE TYPE "public"."enum_depenses_devise" AS ENUM('EUR', 'USD', 'DZD');
  CREATE TYPE "public"."enum_depenses_categorie" AS ENUM('hebergement', 'base-de-donnees', 'ia', 'emails', 'domaine', 'logiciels', 'marketing', 'juridique', 'materiel', 'autre');
  CREATE TYPE "public"."enum_depenses_recurrence" AS ENUM('aucune', 'mensuelle', 'annuelle');
  CREATE TYPE "public"."enum_depenses_statut" AS ENUM('proposee', 'validee');
  CREATE TYPE "public"."enum_depenses_source" AS ENUM('saisie', 'conversation', 'import-vercel', 'import-ia');
  CREATE TYPE "public"."enum_demandes_dev_statut" AS ENUM('proposee', 'a-coder', 'en-cours', 'pr-ouverte', 'terminee', 'refusee');
  CREATE TYPE "public"."enum_demandes_dev_prise_par" AS ENUM('claude-code', 'codex', 'ia-locale', 'humain');
  ALTER TYPE "public"."enum_ai_usage_feature" ADD VALUE 'voice';
  CREATE TABLE "depenses" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"libelle" varchar NOT NULL,
  	"montant" numeric NOT NULL,
  	"devise" "enum_depenses_devise" DEFAULT 'EUR' NOT NULL,
  	"date" timestamp(3) with time zone NOT NULL,
  	"categorie" "enum_depenses_categorie" DEFAULT 'autre' NOT NULL,
  	"fournisseur" varchar,
  	"recurrence" "enum_depenses_recurrence" DEFAULT 'aucune' NOT NULL,
  	"fin" timestamp(3) with time zone,
  	"statut" "enum_depenses_statut" DEFAULT 'validee' NOT NULL,
  	"source" "enum_depenses_source" DEFAULT 'saisie' NOT NULL,
  	"note" varchar,
  	"cle" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "demandes_dev" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"titre" varchar NOT NULL,
  	"description" varchar NOT NULL,
  	"criteres" varchar,
  	"statut" "enum_demandes_dev_statut" DEFAULT 'proposee' NOT NULL,
  	"prise_par" "enum_demandes_dev_prise_par",
  	"issue" numeric,
  	"issue_url" varchar,
  	"pr_url" varchar,
  	"demandee_par" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "agents_scopes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "agents_tools" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "agents_tool_modes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "agents_triggers" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "agents" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "agent_tasks" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "agent_messages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "agent_notifications" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "agent_notifications_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "agents_scopes" CASCADE;
  DROP TABLE "agents_tools" CASCADE;
  DROP TABLE "agents_tool_modes" CASCADE;
  DROP TABLE "agents_triggers" CASCADE;
  DROP TABLE "agents" CASCADE;
  DROP TABLE "agent_tasks" CASCADE;
  DROP TABLE "agent_messages" CASCADE;
  DROP TABLE "agent_notifications" CASCADE;
  DROP TABLE "agent_notifications_rels" CASCADE;
  ALTER TABLE "ai_usage" DROP CONSTRAINT IF EXISTS "ai_usage_agent_id_agents_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_agents_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_agent_tasks_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_agent_messages_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_agent_notifications_fk";
  
  ALTER TABLE "payload_preferences_rels" DROP CONSTRAINT IF EXISTS "payload_preferences_rels_agents_fk";
  
  DROP INDEX IF EXISTS "ai_usage_agent_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_agents_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_agent_tasks_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_agent_messages_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_agent_notifications_id_idx";
  DROP INDEX IF EXISTS "payload_preferences_rels_agents_id_idx";
  ALTER TABLE "campaigns" ADD COLUMN "statut_envoi" "enum_campaigns_statut_envoi" DEFAULT 'brouillon';
  ALTER TABLE "campaigns" ADD COLUMN "programmee_le" timestamp(3) with time zone;
  ALTER TABLE "campaigns" ADD COLUMN "cible_sources" varchar;
  ALTER TABLE "campaigns" ADD COLUMN "cible_depuis_jours" numeric;
  ALTER TABLE "email_deliveries" ADD COLUMN "opened_at" timestamp(3) with time zone;
  ALTER TABLE "email_deliveries" ADD COLUMN "clicked_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "depenses_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "demandes_dev_id" integer;
  CREATE INDEX "depenses_date_idx" ON "depenses" USING btree ("date");
  CREATE INDEX "depenses_categorie_idx" ON "depenses" USING btree ("categorie");
  CREATE INDEX "depenses_statut_idx" ON "depenses" USING btree ("statut");
  CREATE UNIQUE INDEX "depenses_cle_idx" ON "depenses" USING btree ("cle");
  CREATE INDEX "depenses_updated_at_idx" ON "depenses" USING btree ("updated_at");
  CREATE INDEX "depenses_created_at_idx" ON "depenses" USING btree ("created_at");
  CREATE INDEX "demandes_dev_statut_idx" ON "demandes_dev" USING btree ("statut");
  CREATE INDEX "demandes_dev_updated_at_idx" ON "demandes_dev" USING btree ("updated_at");
  CREATE INDEX "demandes_dev_created_at_idx" ON "demandes_dev" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_depenses_fk" FOREIGN KEY ("depenses_id") REFERENCES "public"."depenses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_demandes_dev_fk" FOREIGN KEY ("demandes_dev_id") REFERENCES "public"."demandes_dev"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "campaigns_statut_envoi_idx" ON "campaigns" USING btree ("statut_envoi");
  CREATE INDEX "campaigns_programmee_le_idx" ON "campaigns" USING btree ("programmee_le");
  CREATE INDEX "payload_locked_documents_rels_depenses_id_idx" ON "payload_locked_documents_rels" USING btree ("depenses_id");
  CREATE INDEX "payload_locked_documents_rels_demandes_dev_id_idx" ON "payload_locked_documents_rels" USING btree ("demandes_dev_id");
  ALTER TABLE "classifieds" DROP COLUMN IF EXISTS "agent_verdict";
  ALTER TABLE "classifieds" DROP COLUMN IF EXISTS "agent_name";
  ALTER TABLE "classifieds" DROP COLUMN IF EXISTS "agent_reviewed_at";
  ALTER TABLE "classifieds" DROP COLUMN IF EXISTS "agent_note";
  ALTER TABLE "ai_usage" DROP COLUMN IF EXISTS "agent_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "agents_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "agent_tasks_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "agent_messages_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "agent_notifications_id";
  ALTER TABLE "payload_preferences_rels" DROP COLUMN IF EXISTS "agents_id";
  DROP TYPE "public"."enum_classifieds_agent_verdict";
  DROP TYPE "public"."enum_agents_scopes";
  DROP TYPE "public"."enum_agents_tools";
  DROP TYPE "public"."enum_agents_tool_modes_tool";
  DROP TYPE "public"."enum_agents_tool_modes_mode";
  DROP TYPE "public"."enum_agents_triggers";
  DROP TYPE "public"."enum_agents_status";
  DROP TYPE "public"."enum_agents_provider";
  DROP TYPE "public"."enum_agents_cold_test_result";
  DROP TYPE "public"."enum_agent_tasks_status";
  DROP TYPE "public"."enum_agent_tasks_priority";
  DROP TYPE "public"."enum_agent_tasks_rubrique";
  DROP TYPE "public"."enum_agent_tasks_origin";
  DROP TYPE "public"."enum_agent_messages_to_human";
  DROP TYPE "public"."enum_agent_messages_kind";
  DROP TYPE "public"."enum_agent_messages_from_kind";
  DROP TYPE "public"."enum_agent_messages_channel";
  DROP TYPE "public"."enum_agent_notifications_phase";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_classifieds_agent_verdict" AS ENUM('ok', 'doubt', 'reject');
  CREATE TYPE "public"."enum_agents_scopes" AS ENUM('decouvrir', 'vivre', 'demarches', 'services', 'annonces', 'annuaire', 'sante', 'communaute', 'communication', 'technique', 'pilotage');
  CREATE TYPE "public"."enum_agents_tools" AS ENUM('read-content', 'draft-content', 'web-search', 'message-agents', 'create-tasks', 'draft-email', 'draft-telegram', 'read-inbox', 'read-health', 'review-classifieds', 'translate', 'write-alt-text', 'suggest-tags', 'fix-broken-links');
  CREATE TYPE "public"."enum_agents_tool_modes_tool" AS ENUM('read-content', 'draft-content', 'web-search', 'message-agents', 'create-tasks', 'draft-email', 'draft-telegram', 'read-inbox', 'read-health', 'review-classifieds', 'translate', 'write-alt-text', 'suggest-tags', 'fix-broken-links');
  CREATE TYPE "public"."enum_agents_tool_modes_mode" AS ENUM('execute', 'propose', 'forbidden');
  CREATE TYPE "public"."enum_agents_triggers" AS ENUM('any-task', 'assigned', 'draft-ready', 'inbox', 'report', 'application', 'cron');
  CREATE TYPE "public"."enum_agents_status" AS ENUM('active', 'reserve', 'paused', 'disabled');
  CREATE TYPE "public"."enum_agents_provider" AS ENUM('anthropic', 'openai');
  CREATE TYPE "public"."enum_agents_cold_test_result" AS ENUM('pass', 'fail');
  CREATE TYPE "public"."enum_agent_tasks_status" AS ENUM('new', 'running', 'paused', 'review', 'done', 'cancelled', 'failed');
  CREATE TYPE "public"."enum_agent_tasks_priority" AS ENUM('low', 'normal', 'high', 'urgent');
  CREATE TYPE "public"."enum_agent_tasks_rubrique" AS ENUM('decouvrir', 'vivre', 'demarches', 'services', 'annonces', 'annuaire', 'sante', 'communaute', 'communication', 'technique', 'pilotage');
  CREATE TYPE "public"."enum_agent_tasks_origin" AS ENUM('patron', 'equipe', 'agent', 'cron', 'evenement', 'telegram');
  CREATE TYPE "public"."enum_agent_messages_to_human" AS ENUM('patron', 'equipe');
  CREATE TYPE "public"."enum_agent_messages_kind" AS ENUM('directive', 'rapport', 'question', 'reponse', 'note');
  CREATE TYPE "public"."enum_agent_messages_from_kind" AS ENUM('humain', 'agent', 'systeme', 'membre');
  CREATE TYPE "public"."enum_agent_messages_channel" AS ENUM('admin', 'telegram', 'agent');
  CREATE TYPE "public"."enum_agent_notifications_phase" AS ENUM('before', 'during', 'after', 'order');
  CREATE TABLE "agents_scopes" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_agents_scopes",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "agents_tools" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_agents_tools",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "agents_tool_modes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"tool" "enum_agents_tool_modes_tool" NOT NULL,
  	"mode" "enum_agents_tool_modes_mode" NOT NULL
  );
  
  CREATE TABLE "agents_triggers" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_agents_triggers",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "agents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"status" "enum_agents_status" DEFAULT 'active' NOT NULL,
  	"role_id" varchar,
  	"department" varchar,
  	"mission" varchar NOT NULL,
  	"provider" "enum_agents_provider" DEFAULT 'anthropic' NOT NULL,
  	"model" varchar NOT NULL,
  	"monthly_budget_usd" numeric,
  	"max_steps_per_task" numeric DEFAULT 12,
  	"cold_test_result" "enum_agents_cold_test_result",
  	"cold_test_at" timestamp(3) with time zone,
  	"cold_test_detail" varchar,
  	"memory" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"enable_a_p_i_key" boolean,
  	"api_key" varchar,
  	"api_key_index" varchar
  );
  
  CREATE TABLE "agent_tasks" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"instructions" varchar NOT NULL,
  	"agent_id" integer,
  	"status" "enum_agent_tasks_status" DEFAULT 'new' NOT NULL,
  	"priority" "enum_agent_tasks_priority" DEFAULT 'normal',
  	"rubrique" "enum_agent_tasks_rubrique",
  	"directive" varchar,
  	"origin" "enum_agent_tasks_origin",
  	"issued_by_user_id" integer,
  	"issued_by_agent_id" integer,
  	"parent_id" integer,
  	"budget_usd" numeric,
  	"spent_micros" numeric DEFAULT 0,
  	"steps" numeric DEFAULT 0,
  	"max_steps" numeric,
  	"result" varchar,
  	"stage" varchar,
  	"trace" jsonb,
  	"proposal" jsonb,
  	"reviewed_by_id" integer,
  	"reviewed_at" timestamp(3) with time zone,
  	"error" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "agent_messages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"task_id" integer,
  	"to_agent_id" integer,
  	"to_human" "enum_agent_messages_to_human",
  	"kind" "enum_agent_messages_kind" DEFAULT 'note',
  	"body" varchar NOT NULL,
  	"from_kind" "enum_agent_messages_from_kind",
  	"from_label" varchar,
  	"from_user_id" integer,
  	"from_agent_id" integer,
  	"channel" "enum_agent_messages_channel",
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "agent_notifications" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"phase" "enum_agent_notifications_phase" NOT NULL,
  	"agent_label" varchar,
  	"action_id" varchar,
  	"title" varchar NOT NULL,
  	"body" varchar,
  	"agent_id" integer,
  	"task_id" integer,
  	"attachments" jsonb,
  	"delivery" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "agent_notifications_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  ALTER TABLE "depenses" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "demandes_dev" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "depenses" CASCADE;
  DROP TABLE "demandes_dev" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_depenses_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_demandes_dev_fk";
  
  ALTER TABLE "ai_usage" ALTER COLUMN "feature" SET DATA TYPE text;
  DROP TYPE "public"."enum_ai_usage_feature";
  CREATE TYPE "public"."enum_ai_usage_feature" AS ENUM('reformulate', 'understand', 'agent', 'translate', 'alt-text', 'channel');
  ALTER TABLE "ai_usage" ALTER COLUMN "feature" SET DATA TYPE "public"."enum_ai_usage_feature" USING "feature"::"public"."enum_ai_usage_feature";
  DROP INDEX "campaigns_statut_envoi_idx";
  DROP INDEX "campaigns_programmee_le_idx";
  DROP INDEX "payload_locked_documents_rels_depenses_id_idx";
  DROP INDEX "payload_locked_documents_rels_demandes_dev_id_idx";
  ALTER TABLE "classifieds" ADD COLUMN "agent_verdict" "enum_classifieds_agent_verdict";
  ALTER TABLE "classifieds" ADD COLUMN "agent_name" varchar;
  ALTER TABLE "classifieds" ADD COLUMN "agent_reviewed_at" timestamp(3) with time zone;
  ALTER TABLE "classifieds" ADD COLUMN "agent_note" varchar;
  ALTER TABLE "ai_usage" ADD COLUMN "agent_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "agents_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "agent_tasks_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "agent_messages_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "agent_notifications_id" integer;
  ALTER TABLE "payload_preferences_rels" ADD COLUMN "agents_id" integer;
  ALTER TABLE "agents_scopes" ADD CONSTRAINT "agents_scopes_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."agents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "agents_tools" ADD CONSTRAINT "agents_tools_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."agents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "agents_tool_modes" ADD CONSTRAINT "agents_tool_modes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."agents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "agents_triggers" ADD CONSTRAINT "agents_triggers_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."agents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "agent_tasks" ADD CONSTRAINT "agent_tasks_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "agent_tasks" ADD CONSTRAINT "agent_tasks_issued_by_user_id_users_id_fk" FOREIGN KEY ("issued_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "agent_tasks" ADD CONSTRAINT "agent_tasks_issued_by_agent_id_agents_id_fk" FOREIGN KEY ("issued_by_agent_id") REFERENCES "public"."agents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "agent_tasks" ADD CONSTRAINT "agent_tasks_parent_id_agent_tasks_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."agent_tasks"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "agent_tasks" ADD CONSTRAINT "agent_tasks_reviewed_by_id_users_id_fk" FOREIGN KEY ("reviewed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "agent_messages" ADD CONSTRAINT "agent_messages_task_id_agent_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."agent_tasks"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "agent_messages" ADD CONSTRAINT "agent_messages_to_agent_id_agents_id_fk" FOREIGN KEY ("to_agent_id") REFERENCES "public"."agents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "agent_messages" ADD CONSTRAINT "agent_messages_from_user_id_users_id_fk" FOREIGN KEY ("from_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "agent_messages" ADD CONSTRAINT "agent_messages_from_agent_id_agents_id_fk" FOREIGN KEY ("from_agent_id") REFERENCES "public"."agents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "agent_notifications" ADD CONSTRAINT "agent_notifications_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "agent_notifications" ADD CONSTRAINT "agent_notifications_task_id_agent_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."agent_tasks"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "agent_notifications_rels" ADD CONSTRAINT "agent_notifications_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."agent_notifications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "agent_notifications_rels" ADD CONSTRAINT "agent_notifications_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "agents_scopes_order_idx" ON "agents_scopes" USING btree ("order");
  CREATE INDEX "agents_scopes_parent_idx" ON "agents_scopes" USING btree ("parent_id");
  CREATE INDEX "agents_tools_order_idx" ON "agents_tools" USING btree ("order");
  CREATE INDEX "agents_tools_parent_idx" ON "agents_tools" USING btree ("parent_id");
  CREATE INDEX "agents_tool_modes_order_idx" ON "agents_tool_modes" USING btree ("_order");
  CREATE INDEX "agents_tool_modes_parent_id_idx" ON "agents_tool_modes" USING btree ("_parent_id");
  CREATE INDEX "agents_triggers_order_idx" ON "agents_triggers" USING btree ("order");
  CREATE INDEX "agents_triggers_parent_idx" ON "agents_triggers" USING btree ("parent_id");
  CREATE UNIQUE INDEX "agents_slug_idx" ON "agents" USING btree ("slug");
  CREATE INDEX "agents_role_id_idx" ON "agents" USING btree ("role_id");
  CREATE INDEX "agents_department_idx" ON "agents" USING btree ("department");
  CREATE INDEX "agents_updated_at_idx" ON "agents" USING btree ("updated_at");
  CREATE INDEX "agents_created_at_idx" ON "agents" USING btree ("created_at");
  CREATE INDEX "agent_tasks_agent_idx" ON "agent_tasks" USING btree ("agent_id");
  CREATE INDEX "agent_tasks_status_idx" ON "agent_tasks" USING btree ("status");
  CREATE INDEX "agent_tasks_issued_by_user_idx" ON "agent_tasks" USING btree ("issued_by_user_id");
  CREATE INDEX "agent_tasks_issued_by_agent_idx" ON "agent_tasks" USING btree ("issued_by_agent_id");
  CREATE INDEX "agent_tasks_parent_idx" ON "agent_tasks" USING btree ("parent_id");
  CREATE INDEX "agent_tasks_reviewed_by_idx" ON "agent_tasks" USING btree ("reviewed_by_id");
  CREATE INDEX "agent_tasks_updated_at_idx" ON "agent_tasks" USING btree ("updated_at");
  CREATE INDEX "agent_tasks_created_at_idx" ON "agent_tasks" USING btree ("created_at");
  CREATE INDEX "agent_messages_task_idx" ON "agent_messages" USING btree ("task_id");
  CREATE INDEX "agent_messages_to_agent_idx" ON "agent_messages" USING btree ("to_agent_id");
  CREATE INDEX "agent_messages_from_user_idx" ON "agent_messages" USING btree ("from_user_id");
  CREATE INDEX "agent_messages_from_agent_idx" ON "agent_messages" USING btree ("from_agent_id");
  CREATE INDEX "agent_messages_updated_at_idx" ON "agent_messages" USING btree ("updated_at");
  CREATE INDEX "agent_messages_created_at_idx" ON "agent_messages" USING btree ("created_at");
  CREATE INDEX "agent_notifications_phase_idx" ON "agent_notifications" USING btree ("phase");
  CREATE INDEX "agent_notifications_action_id_idx" ON "agent_notifications" USING btree ("action_id");
  CREATE INDEX "agent_notifications_agent_idx" ON "agent_notifications" USING btree ("agent_id");
  CREATE INDEX "agent_notifications_task_idx" ON "agent_notifications" USING btree ("task_id");
  CREATE INDEX "agent_notifications_updated_at_idx" ON "agent_notifications" USING btree ("updated_at");
  CREATE INDEX "agent_notifications_created_at_idx" ON "agent_notifications" USING btree ("created_at");
  CREATE INDEX "agent_notifications_rels_order_idx" ON "agent_notifications_rels" USING btree ("order");
  CREATE INDEX "agent_notifications_rels_parent_idx" ON "agent_notifications_rels" USING btree ("parent_id");
  CREATE INDEX "agent_notifications_rels_path_idx" ON "agent_notifications_rels" USING btree ("path");
  CREATE INDEX "agent_notifications_rels_users_id_idx" ON "agent_notifications_rels" USING btree ("users_id");
  ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_agents_fk" FOREIGN KEY ("agents_id") REFERENCES "public"."agents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_agent_tasks_fk" FOREIGN KEY ("agent_tasks_id") REFERENCES "public"."agent_tasks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_agent_messages_fk" FOREIGN KEY ("agent_messages_id") REFERENCES "public"."agent_messages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_agent_notifications_fk" FOREIGN KEY ("agent_notifications_id") REFERENCES "public"."agent_notifications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_agents_fk" FOREIGN KEY ("agents_id") REFERENCES "public"."agents"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "ai_usage_agent_idx" ON "ai_usage" USING btree ("agent_id");
  CREATE INDEX "payload_locked_documents_rels_agents_id_idx" ON "payload_locked_documents_rels" USING btree ("agents_id");
  CREATE INDEX "payload_locked_documents_rels_agent_tasks_id_idx" ON "payload_locked_documents_rels" USING btree ("agent_tasks_id");
  CREATE INDEX "payload_locked_documents_rels_agent_messages_id_idx" ON "payload_locked_documents_rels" USING btree ("agent_messages_id");
  CREATE INDEX "payload_locked_documents_rels_agent_notifications_id_idx" ON "payload_locked_documents_rels" USING btree ("agent_notifications_id");
  CREATE INDEX "payload_preferences_rels_agents_id_idx" ON "payload_preferences_rels" USING btree ("agents_id");
  ALTER TABLE "campaigns" DROP COLUMN "statut_envoi";
  ALTER TABLE "campaigns" DROP COLUMN "programmee_le";
  ALTER TABLE "campaigns" DROP COLUMN "cible_sources";
  ALTER TABLE "campaigns" DROP COLUMN "cible_depuis_jours";
  ALTER TABLE "email_deliveries" DROP COLUMN "opened_at";
  ALTER TABLE "email_deliveries" DROP COLUMN "clicked_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "depenses_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "demandes_dev_id";
  DROP TYPE "public"."enum_campaigns_statut_envoi";
  DROP TYPE "public"."enum_depenses_devise";
  DROP TYPE "public"."enum_depenses_categorie";
  DROP TYPE "public"."enum_depenses_recurrence";
  DROP TYPE "public"."enum_depenses_statut";
  DROP TYPE "public"."enum_depenses_source";
  DROP TYPE "public"."enum_demandes_dev_statut";
  DROP TYPE "public"."enum_demandes_dev_prise_par";`)
}
