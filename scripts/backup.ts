// Sauvegarde de la base vers un fichier local (même format v3 que la sauvegarde quotidienne Blob : un seul fichier chiffré).
// Usage : DALIL_DATABASE_URL=… PAYLOAD_SECRET=… pnpm exec tsx scripts/backup.ts <fichier.enc>
import { writeFileSync } from 'node:fs'
import pg from 'pg'
import { backupFile, backupSecret } from '../src/platform/backup/core'

const file = process.argv[2] ?? 'sauvegarde.enc'
const db = new pg.Client({ connectionString: process.env.DALIL_DATABASE_URL })
await db.connect()
const { file: data, bundle } = await backupFile((t, p) => db.query(t, p), backupSecret())
writeFileSync(file, data)
console.log(`Sauvegarde dans ${file} : ${Object.keys(bundle.counts).length} tables, ${Object.values(bundle.counts).reduce((a, b) => a + b, 0)} lignes, clé ${bundle.keyId}`)
await db.end()
