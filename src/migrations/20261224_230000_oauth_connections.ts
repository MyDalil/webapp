import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/** Une ligne par consentement MCP. Ni jeton, ni code, ni identifiant client signé en base. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS oauth_connections (
      id serial PRIMARY KEY,
      user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      family_hash text UNIQUE NOT NULL,
      stamp_hash text NOT NULL,
      client text NOT NULL,
      scope text NOT NULL,
      last_used_at timestamptz NOT NULL DEFAULT now(),
      expires_at timestamptz NOT NULL,
      revoked_at timestamptz,
      alerted_at timestamptz
    );
    CREATE INDEX IF NOT EXISTS oauth_connections_active_idx
      ON oauth_connections(user_id, expires_at) WHERE revoked_at IS NULL;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`DROP TABLE IF EXISTS oauth_connections`)
}
