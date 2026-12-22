import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto'
import { gunzipSync, gzipSync } from 'zlib'

/**
 * Sauvegarde logique de la base : JSON compressé puis chiffré (AES-256-GCM).
 * Clé dérivée du secret Payload (variable Vercel) : un fichier volé est illisible sans elle.
 * Utilisé par la tâche quotidienne (Vercel Blob) et par `scripts/backup.ts` / `scripts/restore-backup.ts`.
 * Format v3 (8 déc. 2026) : toute la base dans un seul fichier.
 */
export type Query = (text: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>

/** Tables techniques recréées seules : jamais sauvegardées. */
// search_index (21 déc. 2026) : index de recherche recalculable (tâche « index-recherche »), 44 Mo sur 101 : hors sauvegarde.
const SKIP = new Set(['rate_limits', 'payload_locked_documents', 'payload_locked_documents_rels', 'payload_preferences', 'payload_preferences_rels', 'dalil_deferred_data', 'search_index'])

/**
 * Journaux techniques (21 déc. 2026) : ils changent chaque nuit sans changer le contenu du site. Ils restent dans la
 * sauvegarde, mais ne comptent pas pour décider si une nouvelle sauvegarde est utile.
 */
export const JOURNAL = new Set(['task_runs', 'metrics_daily', 'audit_log', 'error_logs', 'ai_usage', 'email_deliveries', 'search_misses', 'visitor_sessions', 'users_sessions', 'members_sessions', 'bot_sessions', 'payload_kv', 'confirmations'])

/**
 * Empreinte du contenu, calculée DANS la base (21 déc. 2026, demande de Rad : « pas de relecture quand rien ne change ») :
 * pour chaque table de contenu, nombre de lignes et dernière modification (`updated_at` si la colonne existe). Seuls
 * 32 caractères sortent de la base : aucun transfert payant. Ajout, modification et suppression changent l’empreinte.
 */
export async function contentFingerprint(q: Query): Promise<string> {
  const names = (await tables(q)).filter((t) => !JOURNAL.has(t))
  const { rows: withDate } = await q(`SELECT table_name FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'updated_at'`)
  const dated = new Set(withDate.map((r) => String(r.table_name)))
  const parts = names.map((t) => `SELECT '${t}' AS t, count(*)::text || ':' || ${dated.has(t) ? `COALESCE(max(updated_at)::text, '')` : `''`} AS v FROM "${t}"`)
  if (!parts.length) return ''
  const { rows } = await q(`SELECT md5(string_agg(t || '=' || v, ',' ORDER BY t)) AS h FROM (${parts.join(' UNION ALL ')}) x`)
  return String(rows[0]?.h ?? '')
}

/**
 * Rythme avant le lancement (22 déc. 2026, décision de Rad : « pas besoin de sauvegarde quotidienne pour le moment ») :
 * une passe par semaine, le dimanche. Au lancement : remettre 'sauvegarde' dans DAILY (src/taches.ts) et la valeur 1 ici.
 */
export const BACKUP_EVERY_DAYS = 7

/** Jours au plus sans copie complète, même si rien ne change (filet). */
export const FULL_EVERY_DAYS = 28

/** Décide si la sauvegarde est utile (testé). */
export function backupNeeded(p: { empreinte: string; precedente?: string | null; derniereComplete?: string | null; moisEcrit?: string | null; moisCourant: string; cle?: string | null; cleCourante?: string; now?: Date }): { utile: boolean; raison: string } {
  const now = p.now ?? new Date()
  if (!p.precedente || !p.derniereComplete) return { utile: true, raison: 'première sauvegarde suivie' }
  // Clé changée : l’ancienne copie ne s’ouvre plus avec la clé d’aujourd’hui, une copie neuve est nécessaire (22 déc. 2026).
  if (p.cleCourante && p.cle !== p.cleCourante) return { utile: true, raison: 'nouvelle clé' }
  if (p.moisEcrit !== p.moisCourant) return { utile: true, raison: 'copie du mois' }
  if (now.getTime() - Date.parse(p.derniereComplete) >= FULL_EVERY_DAYS * 864e5 - 3 * 3600e3) return { utile: true, raison: 'copie de sûreté' }
  if (p.empreinte !== p.precedente) return { utile: true, raison: 'contenu modifié' }
  return { utile: false, raison: 'rien n’a changé depuis la dernière sauvegarde' }
}

const key = (secret: string) => createHash('sha256').update(`sauvegarde:${secret}`).digest()

export function seal(secret: string, data: Buffer): Buffer {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', key(secret), iv)
  const body = Buffer.concat([c.update(gzipSync(data)), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), body])
}

export function open(secret: string, file: Buffer): Buffer {
  const d = createDecipheriv('aes-256-gcm', key(secret), file.subarray(0, 12))
  d.setAuthTag(file.subarray(12, 28))
  return gunzipSync(Buffer.concat([d.update(file.subarray(28)), d.final()]))
}

/** Colonnes écrites (les colonnes générées, ex. geom PostGIS, sont recalculées par la base). */
async function columns(q: Query, t: string) {
  const { rows } = await q(`SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 AND is_generated = 'NEVER' ORDER BY ordinal_position`, [t])
  return rows.map((c) => `"${String(c.column_name)}"`).join(', ')
}

export async function tables(q: Query): Promise<string[]> {
  const { rows } = await q(`SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`)
  return rows.map((r) => String(r.tablename)).filter((t) => !SKIP.has(t) && t !== 'spatial_ref_sys')
}

export const sha256 = (b: Buffer) => createHash('sha256').update(b).digest('hex')

/** Empreinte publique de la clé : dit si une sauvegarde est lisible avec le secret du moment, sans le révéler. */
export const keyId = (secret: string) => sha256(key(secret)).slice(0, 12)

/** Ancien format (v2, avant le 8 déc. 2026) : un dossier, une table = un fichier, manifeste avec empreintes. Lecture seule. */
export type Manifest = { at: string; version: 2; keyId: string; counts: Record<string, number>; files: Record<string, { name: string; sha256: string; bytes: number }> }

/** Format v3 (8 déc. 2026) : toute la base dans un seul fichier chiffré (1 écriture Vercel Blob au lieu d’une par table). */
export type Bundle = { at: string; version: 3; keyId: string; counts: Record<string, number>; tables: Record<string, Record<string, unknown>[]> }

/** Alarme « sauvegarde en retard » : le rythme prévu + 1 h de décalage possible de la tâche Vercel + 2 h de marge. */
export const BACKUP_MAX_AGE_HOURS = BACKUP_EVERY_DAYS * 24 + 3

/** Mois gardés en rotation (une case par mois, réécrite 3 mois plus tard). */
export const MONTH_SLOTS = 3

/**
 * Cases fixes de la sauvegarde (8 déc. 2026) : 7 cases tournantes (`jour-1` … `jour-7`) et 3 cases mensuelles. Le stockage
 * ne grossit jamais ; aucun listage ni effacement nécessaire. Une case par passe : au rythme hebdomadaire, les 7 dernières
 * semaines sont gardées (sans rotation, le dimanche réécrirait toujours la même case).
 */
export function slots(env: string, d = new Date()) {
  const pass = Math.floor((d.getTime() / 864e5 + 3) / BACKUP_EVERY_DAYS) // + 3 : la semaine commence le lundi
  const month = d.getUTCFullYear() * 12 + d.getUTCMonth()
  return { jour: `backups/${env}/jour-${(pass % 7) + 1}.enc`, mois: `backups/${env}/mois-${(month % MONTH_SLOTS) + 1}.enc`, moisCourant: d.toISOString().slice(0, 7) }
}

/** Vrai pour un fichier de case (tout autre fichier du dossier est un reste ancien : listé après 30 jours, effacé après accord). */
export const isSlot = (env: string, pathname: string) => new RegExp(`^backups/${env}/(jour-[1-7]|mois-[1-${MONTH_SLOTS}])\\.enc$`).test(pathname)

/**
 * Exporte chaque table dans un instantané transactionnel commun (REPEATABLE READ, lecture seule) : toutes les tables
 * sont lues au même instant, même si la base change pendant l’export. `q` doit donc utiliser une seule connexion.
 * Renvoie un seul fichier chiffré ; l’étiquette d’authentification AES-GCM garantit qu’il est complet et intact.
 */
export async function backupFile(q: Query, secret: string): Promise<{ file: Buffer; bundle: Omit<Bundle, 'tables'> }> {
  const counts: Record<string, number> = {}
  const data: Bundle['tables'] = {}
  await q('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
  try {
    for (const t of await tables(q)) {
      const list = await columns(q, t)
      const { rows } = await q(`SELECT COALESCE(json_agg(x), '[]'::json) AS data FROM (SELECT ${list} FROM "${t}") x`)
      data[t] = rows[0].data as Record<string, unknown>[]
      counts[t] = data[t].length
    }
    await q('COMMIT')
  } catch (e) {
    await q('ROLLBACK').catch(() => {})
    throw e
  }
  const head = { at: new Date().toISOString(), version: 3 as const, keyId: keyId(secret), counts }
  return { file: seal(secret, Buffer.from(JSON.stringify({ ...head, tables: data }))), bundle: head }
}

/** Ouvre un fichier v3 ; message clair si la clé n’est pas la bonne ou si le fichier est abîmé. */
export function openFile(secret: string, file: Buffer): Bundle {
  let b: Bundle
  try {
    b = JSON.parse(open(secret, file).toString())
  } catch {
    throw new Error(`Sauvegarde illisible : mauvaise clé (clé du moment : ${keyId(secret)}) ou fichier abîmé.`)
  }
  if (b.version !== 3) throw new Error('Ce fichier n’est pas une sauvegarde au format v3.')
  return b
}

/**
 * Contrôle de relecture : le fichier déposé s’ouvre avec la clé du moment et contient chaque table, ligne pour ligne.
 * Une sauvegarde qui ne se relit pas est un échec (alerte), jamais une réussite.
 */
export function checkFile(secret: string, file: Buffer, expected: Record<string, number>): { tables: number; lignes: number } {
  const b = openFile(secret, file)
  let lignes = 0
  for (const [t, n] of Object.entries(expected)) {
    const got = b.tables[t]?.length ?? 0
    if (got !== n) throw new Error(`Sauvegarde relue incomplète : table ${t}, ${got} lignes sur ${n}.`)
    lignes += got
  }
  return { tables: Object.keys(expected).length, lignes }
}

/** Vide puis remplit les tables, contraintes différées, séquences recalées. `rowsOf` donne les lignes d’une table. */
async function load(q: Query, names: string[], rowsOf: (t: string) => Record<string, unknown>[]) {
  await q('BEGIN')
  try {
    await q(`SET LOCAL session_replication_role = replica`)
    await q(`TRUNCATE ${names.map((t) => `"${t}"`).join(', ')} CASCADE`)
    for (const t of names) {
      const rows = rowsOf(t)
      const list = await columns(q, t)
      for (let i = 0; i < rows.length; i += 2000) {
        await q(`INSERT INTO "${t}" (${list}) SELECT ${list} FROM json_populate_recordset(NULL::"${t}", $1::json)`, [JSON.stringify(rows.slice(i, i + 2000))])
      }
    }
    const { rows: seqs } = await q(`SELECT c.table_name, c.column_name, pg_get_serial_sequence('"' || c.table_name || '"', c.column_name) AS seq
      FROM information_schema.columns c WHERE c.table_schema = 'public' AND c.column_default LIKE 'nextval%'`)
    for (const s of seqs) if (s.seq && names.includes(String(s.table_name)))
      await q(`SELECT setval('${s.seq}', COALESCE((SELECT MAX("${s.column_name}") FROM "${s.table_name}"), 0) + 1, false)`)
    // Imports notés par `payload migrate` sur une base neuve : la sauvegarde les contient déjà. Sans cet effacement, la
    // mise en ligne suivante les rejouait sur les données restaurées (22 déc. 2026, essai réel : 29 imports).
    const { rows: pending } = await q(`SELECT to_regclass('public.dalil_deferred_data') AS t`)
    if (pending[0]?.t) await q('DELETE FROM dalil_deferred_data')
    await q('COMMIT')
  } catch (e) {
    await q('ROLLBACK')
    throw e
  }
}

/** Restaure un fichier v3 dans une base au même schéma (migrée, vide ou non). */
export async function restoreFile(q: Query, secret: string, file: Buffer) {
  const b = openFile(secret, file)
  await load(q, Object.keys(b.counts), (t) => b.tables[t] ?? [])
  return b
}

/**
 * Restaure l’ancien format v2 (dossier). `get` lit un fichier par nom. Tous les fichiers sont lus et contrôlés avant
 * de toucher à la base. À retirer une fois la dernière sauvegarde v2 effacée (30 jours après le 6 déc. 2026).
 */
export async function restore(q: Query, secret: string, get: (name: string) => Promise<Buffer>) {
  let manifest: Partial<Manifest> & { at: string; counts: Record<string, number> }
  try {
    manifest = JSON.parse(open(secret, await get('manifest.json.enc')).toString())
  } catch {
    throw new Error(`Manifeste illisible : mauvaise clé (clé du moment : ${keyId(secret)}) ou fichier absent.`)
  }
  const names = Object.keys(manifest.counts)
  const blobs = new Map<string, Buffer>()
  for (const t of names) {
    const ref = manifest.files?.[t]
    const file = await get(ref?.name ?? `${t}.json.enc`)
    if (ref && sha256(file) !== ref.sha256) throw new Error(`Fichier ${ref.name} altéré ou incomplet (empreinte différente).`)
    blobs.set(t, file)
  }
  await load(q, names, (t) => JSON.parse(open(secret, blobs.get(t)!).toString()))
  return manifest
}

/**
 * Secret de chiffrement des sauvegardes, par ordre de priorité :
 * 1. BACKUP_SECRET — secret dédié, à conserver hors de Vercel (coffre de l’équipe) : recommandé ;
 * 2. PAYLOAD_SECRET ;
 * 3. dérivé de l’URL de la base (ancien fonctionnement : changer le mot de passe Neon rend les anciennes sauvegardes illisibles).
 * Rotation : garder l’ancien secret tant que des sauvegardes chiffrées avec lui existent (cases mensuelles : 3 mois). Voir platform/AGENTS.md.
 */
export function backupSecret() {
  const url = process.env.DALIL_OWN_DATABASE_URL || process.env.DALIL_DATABASE_URL || process.env.DATABASE_URL || process.env.POSTGRES_URL || ''
  const s = process.env.BACKUP_SECRET || process.env.PAYLOAD_SECRET || (url ? createHash('sha256').update(`dalil:${url}`).digest('hex') : '')
  if (!s) throw new Error('BACKUP_SECRET, PAYLOAD_SECRET ou DALIL_DATABASE_URL requis.')
  return s
}
