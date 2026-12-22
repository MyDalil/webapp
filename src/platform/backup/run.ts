import 'server-only'
import { del, list, put } from '@vercel/blob'
import { payload } from '@/platform/http'
import { lastSuccess } from '@/platform/tasks/run'
import { confirmRef, signCallback } from '@/platform/telegram/callback'
import { notifyStaff } from '@/platform/telegram/notify'
import { backupFile, backupNeeded, checkFile, backupSecret, contentFingerprint, isSlot, keyId, slots, type Query } from './core'


type Client = { query: Query; release: () => void }
type Db = { pool: { connect: () => Promise<Client> } }
const KEEP_DAYS = 30
const OPTIONS = { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/octet-stream', cacheControlMaxAge: 60 } as const

/**
 * Sauvegarde (tâche /api/taches) : un seul fichier chiffré vers Vercel Blob, dans une case fixe. Chaque dimanche avant le
 * lancement (22 déc. 2026, décision de Rad), ou à la demande (action `lancer_tache`).
 * - à chaque passe : `backups/<env>/jour-<1..7>.enc`, case tournante → 7 dernières passes gardées ;
 * - à la première sauvegarde du mois : en plus `backups/<env>/mois-<1..3>.enc` → 3 mois gardés ;
 * - une fois par mois : les restes anciens (hors cases) de plus de 30 jours sont listés et l’équipe reçoit la liste sur
 *   Telegram avec un bouton signé ; ils ne sont effacés qu’après ce clic (action `effacer_vieilles_sauvegardes`).
 * Économe (21 déc. 2026) : si le contenu n’a pas changé (empreinte calculée dans la base), rien n’est relu ni écrit ;
 * une copie complète part quand même toutes les 4 semaines et chaque mois. L’index de recherche, recalculable, n’est pas copié.
 * Coût : ≈ 6 écritures Blob par mois au plus (quota gratuit Hobby : 2 000, partagé avec les photos). Cache CDN 60 s : une case
 * réécrite se relit à jour.
 */
export async function dailyBackup() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return { ignoree: 'BLOB_READ_WRITE_TOKEN absent' }
  const p = await payload()
  const env = process.env.VERCEL_ENV ?? 'local'
  const s = slots(env)
  type Prev = { moisEcrit?: string; empreinte?: string; derniereComplete?: string; fichier?: string; url?: string; cle?: string } | null | undefined
  const last = await lastSuccess('sauvegarde').catch(() => null)
  const previous = last?.result as Prev
  const client = await (p.db as unknown as Db).pool.connect()
  let out
  let empreinte = ''
  try {
    const q: Query = (text, params) => client.query(text, params)
    // 21 déc. 2026 (Rad) : pas de relecture de toute la base quand rien n’a changé. L’empreinte sort en 32 caractères.
    empreinte = await contentFingerprint(q).catch(() => '')
    const derniereComplete = previous?.derniereComplete ?? (previous?.fichier ? last?.at : null)
    const d = backupNeeded({ empreinte, precedente: previous?.empreinte ?? null, derniereComplete, moisEcrit: previous?.moisEcrit, moisCourant: s.moisCourant, cle: previous?.cle, cleCourante: keyId(backupSecret()) })
    if (empreinte && !d.utile)
      return { inchangee: true, raison: d.raison, cle: previous?.cle, empreinte, derniereComplete, moisEcrit: previous?.moisEcrit ?? null, fichier: previous?.fichier ?? null, url: previous?.url ?? null }
    out = await backupFile(q, backupSecret())
  } finally {
    client.release()
  }
  const monthly = previous?.moisEcrit !== s.moisCourant
  const blob = await put(s.jour, out.file, OPTIONS)
  // Relue depuis le stockage (sans cache), avec la clé du moment : la preuve qu’elle est restaurable (22 déc. 2026).
  const back = await fetch(`${blob.url}?relecture=${Date.now()}`, { cache: 'no-store' })
  if (!back.ok) throw new Error(`Sauvegarde déposée mais illisible (HTTP ${back.status}).`)
  const relue = checkFile(backupSecret(), Buffer.from(await back.arrayBuffer()), out.bundle.counts)
  let pending = 0
  if (monthly) {
    await put(s.mois, out.file, OPTIONS)
    const old = await oldBackups(env)
    pending = old.urls.length
    // 8 déc. 2026 (demande de Rad) : rien n’est effacé sans son accord — l’équipe reçoit la liste et un bouton signé.
    if (pending) {
      const ref = confirmRef('effacer_vieilles_sauvegardes', {})
      const data = ref ? signCallback('x', ref) : null
      await notifyStaff(`🗄️ Sauvegardes : ${pending} vieux fichier(s) de plus de 30 jours à effacer (copies du ${old.dossiers.join(', ')}). Les sauvegardes récentes restent. Rien n’est effacé sans ton clic.`, { buttons: data ? [[{ text: 'Effacer ces vieux fichiers', data }]] : [] })
    }
  }
  return {
    fichier: s.jour,
    url: blob.url,
    mensuelle: monthly ? s.mois : null,
    moisEcrit: monthly ? s.moisCourant : previous?.moisEcrit ?? null,
    cle: out.bundle.keyId,
    tables: Object.keys(out.bundle.counts).length,
    lignes: Object.values(out.bundle.counts).reduce((a, b) => a + b, 0),
    octets: out.file.length,
    relue,
    aEffacer: pending,
    empreinte,
    derniereComplete: new Date().toISOString(),
  }
}

/** Restes anciens du dossier des sauvegardes : hors cases et déposés il y a plus de 30 jours (un listage par page). */
export async function oldBackups(env = process.env.VERCEL_ENV ?? 'local') {
  const limit = Date.now() - KEEP_DAYS * 864e5
  const urls: string[] = []
  const days = new Set<string>()
  let cursor: string | undefined
  do {
    const page = await list({ prefix: `backups/${env}/`, cursor, limit: 1000 })
    for (const b of page.blobs) {
      if (isSlot(env, b.pathname) || new Date(b.uploadedAt).getTime() >= limit) continue
      urls.push(b.url)
      days.add(new Date(b.uploadedAt).toISOString().slice(0, 10))
    }
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
  return { urls, dossiers: [...days].sort() }
}

/** Efface les restes anciens (effacements gratuits sur Vercel Blob). Appelé seulement après accord (bouton signé). */
export async function deleteOldBackups() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return { effaces: 0, dossiers: [] as string[] }
  const old = await oldBackups()
  for (let i = 0; i < old.urls.length; i += 500) await del(old.urls.slice(i, i + 500))
  return { effaces: old.urls.length, dossiers: old.dossiers }
}
