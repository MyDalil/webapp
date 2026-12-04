import { beforeEach, describe, expect, it } from 'vitest'
import { referenceSync, resetReferences, setReference } from './store'

describe('référentiels : Neon d’abord, copie du code sinon', () => {
  beforeEach(() => resetReferences())
  it('sans donnée en base : copie du code', () => {
    expect(referenceSync('communes', [1, 2])).toEqual([1, 2])
  })
  it('donnée publiée : elle remplace la copie', () => {
    setReference('communes', [3], [1, 2])
    expect(referenceSync('communes', [1, 2])).toEqual([3])
  })
  it('donnée vide ou d’un autre type : refusée, la copie reste', () => {
    setReference('communes', null, [1])
    setReference('communes', { a: 1 }, [1])
    expect(referenceSync('communes', [1])).toEqual([1])
  })
})
