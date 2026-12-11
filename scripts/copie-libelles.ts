// Copie de secours des libellés des tableaux de bord : recopie les traductions de Neon (Haiku ou relues par l’équipe)
// dans src/platform/i18n/tableaux.ts, pour que la copie du code reste identique à la base (règle « Neon = base de vérité »).
// Après la tâche « Traductions manquantes » : `pnpm payload run scripts/copie-libelles.ts`, puis commit.
import config from '@payload-config'
import { getPayload } from 'payload'
import { readFileSync, writeFileSync } from 'node:fs'
import { DASH_TEXT } from '@/platform/i18n/tableaux'
import { interfaceRows } from '@/platform/i18n/interface'

const payload = await getPayload({ config })
const [en, ar] = await Promise.all([interfaceRows('en', payload, true), interfaceRows('ar', payload, true)])
const q = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`
let changed = 0
const lines = Object.entries(DASH_TEXT).map(([fr, v]) => {
  const next = { en: en.get(fr) ?? v.en, ar: ar.get(fr) ?? v.ar }
  if (next.en !== v.en || next.ar !== v.ar) changed++
  return `  ${q(fr)}: { en: ${q(next.en)}, ar: ${q(next.ar)} },`
})
const file = 'src/platform/i18n/tableaux.ts'
const src = readFileSync(file, 'utf8')
writeFileSync(file, `${src.slice(0, src.indexOf('export const DASH_TEXT'))}export const DASH_TEXT: Record<string, { en: string; ar: string }> = {\n${lines.join('\n')}\n}\n`)
payload.logger.info(`Libellés recopiés depuis Neon : ${changed} modifiés sur ${lines.length}.`)
process.exit(0)
