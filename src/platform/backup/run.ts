import 'server-only'
import { del, list, put } from '@vercel/blob'
import { payload } from '@/platform/http'
import { lastSuccess } from '@/platform/tasks/run'
import { confirmRef, signCallback } from '@/platform/telegram/callback'
import { notifyStaff } from '@/platform/telegram/notify'
import { backupFile, backupSecret, isSlot, slots, type Query } from './core'


type Client = { query: Query; release: () => void }
type Db = { pool: { connect: () => Promise<Client> } }
const KEEP_DAYS = 30
const OPTIONS = { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/octet-stream', cacheControlMaxAge: 60 } as const

/**
 * Sauvegarde quotidienne (tâche /api/taches, 8 déc. 2026) : un seul fichier chiffré vers Vercel Blob, dans une case fixe.
 * - chaque nuit : `backups/<env>/jour-<1..7>.enc` (1 = lundi), réécrite la semaine suivante → 7 jours gardés ;
 * - à la première sauvegarde du mois : en plus `backups/<env>/mois-<1..3>.enc` → 3 mois gardés ;
 * - une fois par mois : les restes anciens (hors cases) de plus de 30 jours sont listés et l’équipe reçoit la liste sur
 *   Telegram avec un bouton signé ; ils ne sont effacés qu’après ce clic (action `effacer_vieilles_sauvegardes`).
 * Coût : ≈ 31 écritures Blob par mois (quota gratuit Hobby : 2 000, partagé avec les photos). Cache CDN 60 s : une case
 * réécrite se relit à jour.
 */
export async function dailyBackup() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return { ignoree: 'BLOB_READ_WRITE_TOKEN absent' }
  const p = await payload()
  const env = process.env.VERCEL_ENV ?? 'local'
  const s = slots(env)
  const previous = (await lastSuccess('sauvegarde').catch(() => null))?.result as { moisEcrit?: string } | null | undefined
  const monthly = previous?.moisEcrit !== s.moisCourant
  const client = await (p.db as unknown as Db).pool.connect()
  let out
  try {
    out = await backupFile((text, params) => client.query(text, params), backupSecret())
  } finally {
    client.release()
  }
  const blob = await put(s.jour, out.file, OPTIONS)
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
    aEffacer: pending,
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
