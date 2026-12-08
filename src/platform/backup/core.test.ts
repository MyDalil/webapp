import { describe, expect, it } from 'vitest'
import { confirmRef, readConfirmRef } from '@/platform/telegram/callback'
import { BACKUP_MAX_AGE_HOURS, backupFile, isSlot, openFile, slots, type Query } from './core'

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

  it('cases fixes : 7 jours, 3 mois en rotation', () => {
    const tue = slots('production', new Date('2026-12-08T02:10:00Z'))
    expect(tue.jour).toBe('backups/production/jour-2.enc')
    expect(slots('production', new Date('2026-12-13T02:10:00Z')).jour).toBe('backups/production/jour-7.enc')
    expect(slots('production', new Date('2026-12-15T02:10:00Z')).jour).toBe(tue.jour)
    expect(tue.moisCourant).toBe('2026-12')
    const months = ['2026-12', '2027-01', '2027-02'].map((m) => slots('production', new Date(`${m}-01T02:00:00Z`)).mois)
    expect(new Set(months).size).toBe(3)
    expect(slots('production', new Date('2027-03-01T02:00:00Z')).mois).toBe(months[0])
    expect(isSlot('production', tue.jour)).toBe(true)
    expect(isSlot('production', months[2])).toBe(true)
    expect(isSlot('production', 'backups/production/2026-12-06/places.json.enc')).toBe(false)
    expect(isSlot('production', 'backups/production/jour-8.enc')).toBe(false)
  })

  it('alarme : un retard d’une heure de la tâche Vercel ne déclenche rien, une nuit manquée oui', () => {
    expect(25 > BACKUP_MAX_AGE_HOURS).toBe(false)
    expect(29 > BACKUP_MAX_AGE_HOURS).toBe(true)
  })
  it('effacement des vieux fichiers : seulement par bouton signé', () => {
    expect(confirmRef('effacer_vieilles_sauvegardes', {})).toBe('x')
    expect(readConfirmRef('x')).toEqual({ name: 'effacer_vieilles_sauvegardes', input: { confirmer: true } })
  })
})
