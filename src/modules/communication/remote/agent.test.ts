import { describe, expect, it } from 'vitest'
import type { ActionDef } from '@/platform/actions/types'
import { CORE_TOOLS, OUT_OF_REACH, catalogue, parseTurn, runAgent } from './agent'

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
  it('un résultat bloqué ne produit ni faux succès ni boutons de validation', async () => {
    const s = scripted(['{"action":"traiter_signalement","input":{}}', '{"final":"Fait."}'])
    const result = {
      ok: false, summary: 'Correction bloquée. Service indisponible.', cause: 'Service indisponible.', prochaineAction: 'Relancez la demande.',
      collection: 'places', id: 77, aConfirmer: { name: 'publier_fiche', input: { id: 77 } },
    }
    const out = (await runAgent('Corrige', ACTIONS, [], { ...s.deps, run: async () => result }))!
    expect(out.steps[0].ok).toBe(false)
    expect(out.text).not.toContain('Fait')
    expect(out.text.match(/Service indisponible/g)).toHaveLength(1)
    expect(out.text).toContain('Relancez la demande.')
    expect([out.drafts, out.results, out.confirms]).toEqual([[], [], []])
  })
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
    for (const n of OUT_OF_REACH) expect(s.prompts[0]).not.toContain(n)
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

describe('agent conversationnel : savoir-faire (5 déc. 2026)', () => {
  const SAVOIR = [...ACTIONS, def('proposer_savoir_faire', 'staff', false), def('valider_savoir_faire', 'admin', false)]
  function withProposal(turns: string[]) {
    const ran: string[] = []
    const systems: string[] = []
    return {
      ran,
      systems,
      deps: {
        call: async (sys: string) => {
          systems.push(sys)
          return turns.shift() ?? null
        },
        run: async (name: string) => {
          ran.push(name)
          return name === 'proposer_savoir_faire' ? { summary: 'Savoir-faire n° 7 proposé', aConfirmer: { name: 'valider_savoir_faire', input: { id: 7 }, titre: 'Corriger un numéro signalé' } } : { summary: 'lu' }
        },
      },
    }
  }
  it('proposer = écrit en attente ; la validation devient un bouton humain, jamais exécutée par l’agent', async () => {
    const s = withProposal(['{"action":"proposer_savoir_faire","input":{"titre":"Corriger un numéro signalé"}}', '{"action":"valider_savoir_faire","input":{"id":7}}', '{"final":"Je propose de le faire seul la prochaine fois."}'])
    const out = (await runAgent('Corrige le numéro', SAVOIR, [], s.deps))!
    expect(s.ran).toEqual(['proposer_savoir_faire'])
    expect(out.confirms).toEqual([{ name: 'valider_savoir_faire', title: 'Corriger un numéro signalé', input: { id: 7 } }])
    expect(out.drafts).toEqual([])
  })
  it('une seule proposition par demande', async () => {
    const s = withProposal(['{"action":"proposer_savoir_faire","input":{}}', '{"action":"proposer_savoir_faire","input":{}}', '{"final":"ok"}'])
    await runAgent('x', SAVOIR, [], s.deps)
    expect(s.ran).toEqual(['proposer_savoir_faire'])
  })
  it('savoir-faire en place transmis au modèle ; usages = numéros cités ET connus', async () => {
    const s = withProposal(['{"final":"Fait.","savoir":[3,99]}'])
    const out = (await runAgent('Corrige le numéro', SAVOIR, [], s.deps, { savoir: [{ id: 3, texte: '[3] Corriger un numéro signalé\nQuand : signalement\nConsigne : traiter_signalement' }] }))!
    expect(s.systems[0]).toContain('[3] Corriger un numéro signalé')
    expect(out.applied).toEqual([3])
  })
  it('sans savoir-faire : consigne inchangée, aucun usage', async () => {
    const s = withProposal(['{"final":"Fait.","savoir":[3]}'])
    const out = (await runAgent('x', SAVOIR, [], s.deps))!
    expect(s.systems[0]).not.toContain('Savoir-faire en place')
    expect(out.applied).toEqual([])
  })
  it('lecture de « savoir » dans la réponse finale', () => {
    expect(parseTurn('{"final":"ok","savoir":[2,"x",-1,4]}')).toEqual({ final: 'ok', savoir: [2, 4] })
    expect(parseTurn('{"final":"ok","savoir":[]}')).toEqual({ final: 'ok' })
  })
})

describe('agent conversationnel : catalogue des outils (7 déc. 2026)', () => {
  const many = [
    ...CORE_TOOLS.map((n) => def(n, 'staff', false)),
    { ...def('tester_newsletter', 'staff', false), title: 'Envoyer un test de la newsletter', description: 'Envoie la campagne à une adresse de test.' },
    { ...def('supprimer_donnee', 'admin', false), title: 'Supprimer une fiche', description: 'Corbeille 30 jours.' },
    ...Array.from({ length: 80 }, (_, i) => def(`outil_${i}`, 'staff', true)),
  ]
  it('index complet : chaque outil nommé, jamais tronqué', () => {
    const c = catalogue(many, 'bonjour')
    for (const a of many) expect(c).toContain(`${a.name} : `)
    expect(c).toContain('supprimer_donnee : Supprimer une fiche [humain]')
  })
  it('détail : outils de base, outils utilisés, outils proches de la demande', () => {
    const detail = (c: string) => c.split('Détail des outils :')[1]
    const c = catalogue(many, 'envoie un test de la newsletter', new Set(['outil_3']))
    for (const n of CORE_TOOLS) expect(detail(c)).toContain(`"name":"${n}"`)
    expect(detail(c)).toContain('"name":"tester_newsletter"')
    expect(detail(c)).toContain('"name":"outil_3"')
    expect(detail(c)).not.toContain('"name":"outil_4"')
  })
})
