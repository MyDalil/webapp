import { describe, expect, it, vi } from 'vitest'
import { relay } from '../../../scripts/relais-mac.mjs'

const uuid = '11111111-2222-4333-8444-555555555555'
const ref = (ref: string) => ({ ref, repo: { full_name: 'MyDalil/webapp' } })
const pr = { number: 12, state: 'open', html_url: 'https://github.com/MyDalil/webapp/pull/12', head: ref('dalil/dev-2'), base: ref('preview'), body: 'Demande DALIL n° 2\nCloses #7' }

describe('Relais local GitHub', () => {
  it('refuse les valeurs libres avant tout appel à GitHub', () => {
    const api = vi.fn(), lock = vi.fn()
    for (const args of [['ticket', '1', 'privé'], ['pr', '1', '2;exemple'], ['ticket', '1', uuid, 'autre'], ['pr', '-1', '42']]) {
      expect(() => relay(args, api, lock)).toThrow()
    }
    expect(api).not.toHaveBeenCalled()
    expect(lock).not.toHaveBeenCalled()
  })
  it('réserve avant de créer le ticket générique et ne republie pas après une coupure', () => {
    const keys = new Set<string>()
    const reserve = (name: string) => {
      if (keys.has(name)) throw new Error('déjà réservé')
      keys.add(name)
    }
    const api = vi.fn((args: string[]) => {
      expect(keys.size).toBe(1)
      expect(args).toContain('title=Demande DALIL n° 2')
      expect(args).toContain('labels[]=a-coder')
      expect(args.join(' ')).toContain('<!-- dalil-dev:v1:2:' + uuid + ' -->')
      throw new Error('interruption')
    })
    expect(() => relay(['ticket', '2', uuid], api, reserve)).toThrow('interruption')
    expect(() => relay(['ticket', '2', uuid], api, reserve)).toThrow('déjà réservé')
    expect(api).toHaveBeenCalledTimes(1)
  })
  it('réutilise une seule PR du dépôt et refuse une PR fermée ou en direction de main', () => {
    const lock = vi.fn()
    const api = vi.fn().mockReturnValueOnce(JSON.stringify([pr])).mockReturnValueOnce(JSON.stringify([{ ...pr, state: 'closed' }]))
      .mockReturnValueOnce(JSON.stringify([{ ...pr, base: ref('main') }]))
    expect(relay(['pr', '2', '7'], api, lock)).toEqual({ pr: pr.html_url, rejoue: true })
    expect(() => relay(['pr', '2', '7'], api, lock)).toThrow()
    expect(() => relay(['pr', '2', '7'], api, lock)).toThrow()
    expect(lock).not.toHaveBeenCalled()
  })
  it('ouvre uniquement vers preview et rattache le bon ticket', () => {
    const api = vi.fn().mockReturnValueOnce('[]').mockReturnValueOnce(JSON.stringify(pr))
    expect(relay(['pr', '2', '7'], api, vi.fn())).toEqual({ pr: pr.html_url, rejoue: false })
    expect(api.mock.calls[1][0]).toEqual(expect.arrayContaining(['body=' + pr.body, 'head=dalil/dev-2', 'base=preview']))
  })
})
