import { describe, expect, it } from 'vitest'
import { parsePlugins, pluginEnabled } from './plugins'

describe('pluginEnabled', () => {
  it('sans variable : communication', () => {
    expect(pluginEnabled('communication', undefined)).toBe(true)
  })

  it('variable vide : aucun extra', () => {
    expect([...parsePlugins('')]).toEqual([])
    expect(pluginEnabled('communication', '')).toBe(false)
  })

  it('espaces et casse tolérés ; anciens noms (agents, cockpit) ignorés', () => {
    expect([...parsePlugins(' Agents , cockpit, Communication ')]).toEqual(['communication'])
  })
})
