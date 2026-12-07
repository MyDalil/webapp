import { describe, expect, it } from 'vitest'
import { needsOperation, operationTitle } from './store'

describe('opérations à confirmer', () => {
  it('une référence signée suffit quand l’entrée ne porte que le numéro', () => {
    expect(needsOperation({ id: 3, collection: 'places' }, true)).toBe(false)
    expect(needsOperation({ id: 3, confirmer: true }, true)).toBe(false)
  })
  it('opération stockée dès que l’entrée porte un motif, des champs ou une liste', () => {
    expect(needsOperation({ id: 3, collection: 'practitioners', motif: 'Doublon' }, true)).toBe(true)
    expect(needsOperation({ collection: 'practitioners', ids: [1, 2] }, false)).toBe(true)
    expect(needsOperation({ id: 3 }, false)).toBe(true)
  })
  it('champs obligatoires connus : une option facultative (raison d’un arrêt) garde le code court, un motif obligatoire non', () => {
    expect(needsOperation({ raison: 'maintenance' }, true, [])).toBe(false)
    expect(needsOperation({ id: 3, collection: 'practitioners', motif: 'Doublon' }, true, ['collection', 'id', 'motif'])).toBe(true)
  })
  it('titre lisible, liste abrégée', () => {
    expect(operationTitle('Supprimer des fiches', { collection: 'practitioners', ids: [1, 2, 3, 4, 5, 6, 7, 8], confirmer: true })).toBe('Supprimer des fiches — collection : practitioners · ids : 1, 2, 3, 4, 5, 6… (8)')
    expect(operationTitle('Modifier', { champs: { city: 'Oran' } })).toBe('Modifier — champs : {"city":"Oran"}')
  })
})
