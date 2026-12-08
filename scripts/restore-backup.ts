// Restauration d’une sauvegarde dans une base au même schéma (d’abord : pnpm payload migrate).
// Source : fichier `.enc` (format v3 : local ou URL Blob d’une case, ex. …/backups/production/jour-2.enc),
// ou ancien format v2 : dossier local ou préfixe d’URL du dossier du jour (fichiers listés dans le manifeste).
// Usage : DALIL_DATABASE_URL=… PAYLOAD_SECRET=… pnpm exec tsx scripts/restore-backup.ts <fichier.enc | dossier | préfixe d’URL>
// ⚠ Vide puis remplit les tables : jamais sur la production sans sauvegarde du moment (règle 6).
import { readFileSync } from 'node:fs'
import path from 'node:path'
import pg from 'pg'
import { backupSecret, restore, restoreFile } from '../src/platform/backup/core'

const src = process.argv[2]
if (!src) throw new Error('Indiquez le fichier, le dossier ou le préfixe d’URL de la sauvegarde.')
const remote = /^https?:\/\//.test(src)
const read = async (where: string) => (remote ? Buffer.from(await (await fetch(where)).arrayBuffer()) : readFileSync(where))
const db = new pg.Client({ connectionString: process.env.DALIL_DATABASE_URL })
await db.connect()
const m = /\.enc$/.test(src) && !/manifest\.json\.enc$/.test(src)
  ? await restoreFile((t, p) => db.query(t, p), backupSecret(), await read(src))
  : await restore((t, p) => db.query(t, p), backupSecret(), (name) => read(remote ? `${src.replace(/\/$/, '')}/${name}` : path.join(src, name)))
console.log(`Restauré : sauvegarde du ${m.at}, ${Object.keys(m.counts).length} tables, ${Object.values(m.counts).reduce((a, b) => a + b, 0)} lignes`)
await db.end()
