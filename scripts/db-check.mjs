// Vérifie la base avant le build Vercel. En cas d’échec : message d’erreur exact (sans secret) dans le journal
// du build Vercel (privé), puis arrêt du build. Rien n’est publié : le stockage Blob du projet est public.
import pg from 'pg'
import { del } from '@vercel/blob'

const url = process.env.DALIL_OWN_DATABASE_URL || process.env.DALIL_DATABASE_URL || process.env.DATABASE_URL || process.env.POSTGRES_URL || ''
const host = (() => {
  try {
    return new URL(url).hostname.replace(/^[^.]+/, '…')
  } catch {
    return 'adresse absente'
  }
})()
const report = (lines) => {
  console.log([`Relevé : ${new Date().toISOString()}`, `Environnement : ${process.env.VERCEL_ENV ?? 'local'} · commit ${process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? '?'}`, `Hôte : ${host}`, ...lines].join('\n'))
}
// Ancien rapport public : effacé s’il existe encore. Un échec ici n’arrête jamais le build.
if (process.env.BLOB_READ_WRITE_TOKEN) {
  try {
    await del('diag/base.txt')
  } catch (e) {
    console.log('Ancien rapport public non effacé :', e.message)
  }
}
const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 15000 })
try {
  await client.connect()
  const size = await client.query('select pg_size_pretty(pg_database_size(current_database())) as taille')
  report(['État : base joignable', `Taille : ${size.rows[0].taille}`])
  await client.end()
} catch (e) {
  report(['État : base INJOIGNABLE', `Code : ${e.code ?? '-'}`, `Message : ${String(e.message).replace(/postgres(ql)?:\/\/\S+/g, '[adresse masquée]')}`])
  process.exit(1)
}
