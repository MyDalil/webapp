import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { confirmRef, readConfirmRef } from '@/platform/telegram/callback'
import { BACKUP_EVERY_DAYS, BACKUP_MAX_AGE_HOURS, backupFile, backupNeeded, checkFile, isSlot, openFile, restoreFile, slots, type Query } from './core'

/** Base factice : une table « places » (2 lignes) et une table technique jamais sauvegardée. */
const fake: Query = async (text) => {
  if (text.includes('FROM pg_tables')) return { rows: [{ tablename: 'places' }, { tablename: 'rate_limits' }] }
  if (text.includes('information_schema.columns')) return { rows: [{ column_name: 'id' }, { column_name: 'name' }] }
  if (text.includes('json_agg')) return { rows: [{ data: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }] }] }
  return { rows: [] }
}

describe('sauvegarde v3', () => {
  it('un seul fichier chiffré, relisible avec la bonne clé seulement', async () => {
    const { file, bundle } = await backupFile(fake, 'secret')
    expect(bundle.counts).toEqual({ places: 2 })
    const b = openFile('secret', file)
    expect(b.version).toBe(3)
    expect(b.tables.places).toEqual([{ id: 1, name: 'A' }, { id: 2, name: 'B' }])
    expect(() => openFile('autre', file)).toThrow(/mauvaise clé/)
    const broken = Buffer.from(file)
    broken[broken.length - 1] ^= 1
    expect(() => openFile('secret', broken)).toThrow(/abîmé/)
  })

  it('restauration : les anciens imports en attente sont effacés, dans la même transaction', async () => {
    const { file } = await backupFile(fake, 'secret')
    const run = async (table: string | null) => {
      const calls: string[] = []
      await restoreFile(async (text, params) => {
        calls.push(text)
        return text.includes('to_regclass') ? { rows: [{ t: table }] } : fake(text, params)
      }, 'secret', file)
      return calls
    }
    const calls = await run('dalil_deferred_data')
    expect(calls.indexOf('DELETE FROM dalil_deferred_data')).toBeGreaterThan(calls.findIndex((c) => c.startsWith('INSERT INTO "places"')))
    expect(calls.at(-1)).toBe('COMMIT')
    expect(calls.at(-2)).toBe('DELETE FROM dalil_deferred_data')
    expect(await run(null)).not.toContain('DELETE FROM dalil_deferred_data')
  })

  it('relecture : même clé et toutes les lignes, sinon échec', async () => {
    const { file, bundle } = await backupFile(fake, 'secret')
    expect(checkFile('secret', file, bundle.counts)).toEqual({ tables: 1, lignes: 2 })
    expect(() => checkFile('autre', file, bundle.counts)).toThrow(/mauvaise clé/)
    expect(() => checkFile('secret', file, { places: 3 })).toThrow(/2 lignes sur 3/)
  })

  it('cases fixes : 7 semaines, 3 mois en rotation', () => {
    const tue = slots('production', new Date('2026-12-08T02:10:00Z'))
    // Même semaine (lundi → dimanche) : même case ; sept dimanches de suite : sept cases ; le huitième reprend la première.
    expect(slots('production', new Date('2026-12-13T02:10:00Z')).jour).toBe(tue.jour)
    expect(slots('production', new Date('2026-12-14T02:10:00Z')).jour).not.toBe(tue.jour)
    const sundays = Array.from({ length: 8 }, (_, i) => slots('production', new Date(Date.UTC(2026, 11, 13 + 7 * i, 2))).jour)
    expect(new Set(sundays.slice(0, 7)).size).toBe(7)
    expect(sundays[7]).toBe(sundays[0])
    expect(tue.moisCourant).toBe('2026-12')
    const months = ['2026-12', '2027-01', '2027-02'].map((m) => slots('production', new Date(`${m}-01T02:00:00Z`)).mois)
    expect(new Set(months).size).toBe(3)
    expect(slots('production', new Date('2027-03-01T02:00:00Z')).mois).toBe(months[0])
    expect(isSlot('production', tue.jour)).toBe(true)
    expect(isSlot('production', months[2])).toBe(true)
    expect(isSlot('production', 'backups/production/2026-12-06/places.json.enc')).toBe(false)
    expect(isSlot('production', 'backups/production/jour-8.enc')).toBe(false)
  })

  it('alarme : rythme hebdomadaire, un retard d’une heure ne déclenche rien, un dimanche manqué oui', () => {
    expect(7 * 24 + 1 > BACKUP_MAX_AGE_HOURS).toBe(false)
    expect(8 * 24 > BACKUP_MAX_AGE_HOURS).toBe(true)
  })
  it('effacement des vieux fichiers : seulement par bouton signé', () => {
    expect(confirmRef('effacer_vieilles_sauvegardes', {})).toBe('x')
    expect(readConfirmRef('x')).toEqual({ name: 'effacer_vieilles_sauvegardes', input: { confirmer: true } })
  })
})

describe('backupNeeded (21 déc. 2026 : pas de relecture sans changement)', () => {
  const now = new Date('2026-12-21T02:00:00Z')
  const base = { empreinte: 'a', precedente: 'a', derniereComplete: '2026-12-19T02:00:00Z', moisEcrit: '2026-12', moisCourant: '2026-12', now }
  it('saute quand rien n’a changé', () => expect(backupNeeded(base).utile).toBe(false))
  it('sauvegarde quand le contenu change', () => expect(backupNeeded({ ...base, empreinte: 'b' })).toEqual({ utile: true, raison: 'contenu modifié' }))
  it('fait une copie complète toutes les 4 semaines même sans changement', () => {
    expect(backupNeeded({ ...base, derniereComplete: '2026-12-14T02:00:00Z' }).utile).toBe(false)
    expect(backupNeeded({ ...base, derniereComplete: '2026-11-23T02:00:00Z' }).raison).toBe('copie de sûreté')
  })
  it('fait la copie du mois', () => expect(backupNeeded({ ...base, moisCourant: '2027-01' }).raison).toBe('copie du mois'))
  it('refait une copie quand la clé a changé', () => {
    expect(backupNeeded({ ...base, cle: 'x', cleCourante: 'y' }).raison).toBe('nouvelle clé')
    expect(backupNeeded({ ...base, cle: 'y', cleCourante: 'y' }).utile).toBe(false)
  })
  it('sauvegarde la première fois', () => expect(backupNeeded({ ...base, precedente: null }).utile).toBe(true))

  // Décision de Rad (22 déc. 2026) : copie hebdomadaire seulement avant le lancement. `LAUNCHED = true` fait échouer ce
  // test tant que la copie quotidienne n’est pas remise : impossible de l’oublier.
  it('au lancement, la sauvegarde redevient quotidienne', () => {
    const src = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8')
    const lance = /LAUNCHED = true/.test(src('../../app/robots.ts'))
    const quotidienne = /DAILY = \[[^\]]*'sauvegarde'/.test(src('../../taches.ts'))
    expect(/LAUNCHED = (true|false)/.test(src('../../app/robots.ts'))).toBe(true)
    if (lance) expect({ quotidienne, rythme: BACKUP_EVERY_DAYS }).toEqual({ quotidienne: true, rythme: 1 })
    else expect({ quotidienne, rythme: BACKUP_EVERY_DAYS }).toEqual({ quotidienne: false, rythme: 7 })
  })
})
