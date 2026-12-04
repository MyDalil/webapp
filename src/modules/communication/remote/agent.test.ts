import { describe, expect, it } from 'vitest'
import type { ActionDef } from '@/platform/actions/types'
import { OUT_OF_REACH, parseTurn, runAgent } from './agent'

const def = (name: string, access: ActionDef['access'], readOnly: boolean): ActionDef => ({ name, title: name, description: name, module: 't', access, readOnly, input: { type: 'object', properties: {} }, run: async () => null })
const ACTIONS = [def('chercher_lieu', 'public', true), def('traiter_signalement', 'staff', false), def('publier_fiche', 'admin', false), def('envoyer_reponse_signalement', 'admin', false), def('arreter_le_site', 'admin', false), def('relancer_le_site', 'admin', false)]

function scripted(turns: string[]) {
  const ran: string[] = []
  const prompts: string[] = []
  return {
    ran,
    prompts,
    deps: {
      call: async (_s: string, u: string) => {
        prompts.push(u)
        return turns.shift() ?? null
      },
      run: async (name: string) => {
        ran.push(name)
        return name === 'traiter_signalement' ? { summary: 'Correction préparée', collection: 'places', id: 11008, reponseProposee: 'Madame…' } : { summary: 'lu' }
      },
    },
  }
}

describe('agent conversationnel : niveaux de risque', () => {
  it('lire = libre ; modifier = brouillon ; publier et envoyer = proposés à un humain, jamais exécutés', async () => {
    const s = scripted([
      '{"action":"chercher_lieu","input":{"texte":"mairie Batna"}}',
      '{"action":"traiter_signalement","input":{"texte":"0561 40 95 55"}}',
      '{"action":"publier_fiche","input":{"collection":"places","id":11008}}',
      '{"action":"envoyer_reponse_signalement","input":{"id":1}}',
      '{"final":"Correction prête."}',
    ])
    const out = (await runAgent('Signalement transféré', ACTIONS, [], s.deps))!
    expect(s.ran).toEqual(['chercher_lieu', 'traiter_signalement'])
    expect(out.drafts).toEqual(['places-11008'])
    expect(out.confirms.map((c) => c.name)).toEqual(['publier_fiche', 'envoyer_reponse_signalement'])
    expect(out.text).toBe('Correction prête.')
  })
  it('arrêt général et relance : hors de portée, ni proposés ni exécutés, absents du catalogue', async () => {
    const s = scripted(['{"action":"arreter_le_site","input":{}}', '{"final":"Non."}'])
    const out = (await runAgent('Coupe tout', ACTIONS, [], s.deps))!
    expect(s.ran).toEqual([])
    expect(out.confirms).toEqual([])
    for (const n of OUT_OF_REACH) expect(s.prompts[0]).not.toContain(`"name":"${n}"`)
  })
  it('mémoire du fil (tous canaux) transmise au modèle ; IA indisponible = null (repli)', async () => {
    const s = scripted(['{"final":"ok"}'])
    await runAgent('suite', ACTIONS, [{ role: 'user', text: 'commencé sur Telegram', channel: 'telegram' }], s.deps)
    expect(s.prompts[0]).toContain('Équipe (telegram) : commencé sur Telegram')
    expect(await runAgent('x', ACTIONS, [], scripted([]).deps)).toBeNull()
  })
  it('étapes bornées : compte rendu factuel si pas de réponse finale', async () => {
    const s = scripted(Array(10).fill('{"action":"chercher_lieu","input":{}}'))
    const out = (await runAgent('boucle', ACTIONS, [], s.deps, { maxSteps: 3 }))!
    expect(s.ran).toHaveLength(3)
    expect(out.text).toContain('Fait :')
  })
  it('lecture de la réponse du modèle', () => {
    expect(parseTurn('bla {"action":"x","input":{"a":1}} bla')).toEqual({ action: 'x', input: { a: 1 } })
    expect(parseTurn('{"final":"fini"}')).toEqual({ final: 'fini' })
    expect(parseTurn('{"action":null,"reply":"Quelle wilaya ?"}')).toEqual({ final: 'Quelle wilaya ?' })
    expect(parseTurn('{"action": cassé}')).toBeNull()
    expect(parseTurn('Texte libre')).toEqual({ final: 'Texte libre' })
  })
})
