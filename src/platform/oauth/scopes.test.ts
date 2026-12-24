import { describe, expect, it } from 'vitest'
import { choices, chosenScope, mcpAllows, mcpConfirmed, requestedScope, scopes } from './scopes'

const read = (name: string) => ({ name, access: 'staff' as const, readOnly: true })
const write = (name: string, access: 'staff' | 'admin' = 'staff') => ({ name, access, readOnly: false })

describe('périmètre de la connexion MCP', () => {
  it('applique le plafond du client et le rôle actuel, même pour un formulaire modifié', () => {
    expect(requestedScope('mcp:read mcp:draft')).toBe('mcp:draft')
    expect(requestedScope('mcp:read inconnu')).toBeNull()
    expect(choices('admin', 'mcp').map((p) => p.scope)).toEqual(['mcp:read', 'mcp:draft', 'mcp:publish', 'mcp:dev', 'mcp:full'])
    expect(chosenScope('patron', 'mcp:read', 'mcp:full')).toBeUndefined()
    expect(chosenScope('editor', 'mcp', 'mcp:publish')).toBeUndefined()
    expect(chosenScope('admin', 'mcp', 'mcp')).toBeUndefined()
    expect(chosenScope('admin', 'mcp', undefined)).toBeUndefined()
    expect(chosenScope('patron', 'mcp', 'mcp:full')).toBe('mcp:full')
  })
  it('réserve le traitement des demandes approuvées au profil de développement des propriétaires', () => {
    expect(choices('patron', 'mcp:dev').map((p) => p.scope)).toEqual(['mcp:dev'])
    expect(choices('editor', 'mcp:dev')).toEqual([])
    expect(chosenScope('admin', 'mcp:publish', 'mcp:dev')).toBeUndefined()
    expect(chosenScope('admin', 'mcp:dev', 'mcp:read')).toBeUndefined()
    for (const name of ['demandes_developpement', 'reserver_ticket_dev', 'prendre_demande_dev', 'livrer_demande_dev', 'signaler_blocage_dev', 'suivre_livraisons_dev']) {
      const def = name === 'demandes_developpement' ? read(name) : write(name, 'admin')
      expect(mcpAllows(def, true, 'mcp:dev')).toBe(true)
      expect(mcpAllows(def, false, 'mcp:dev')).toBe(false)
      expect(mcpConfirmed(name, true, 'mcp:dev')).toBe(!def.readOnly)
    }
    for (const name of ['proposer_developpement', 'lancer_developpement', 'reprendre_demande_dev', 'parler_a_dalil', 'publier_fiche', 'etat_du_site']) {
      expect(mcpAllows(read(name), true, 'mcp:dev')).toBe(false)
      expect(mcpConfirmed(name, true, 'mcp:dev')).toBe(false)
    }
    expect(mcpAllows({ ...read('rechercher'), access: 'public' }, true, 'mcp:dev')).toBe(false)
  })
  it('la gestion des accès n’est jamais déléguée, y compris via une clé API', () => {
    for (const scope of [undefined, ...scopes]) {
      expect(mcpAllows(read('mes_connexions_mcp'), true, scope)).toBe(false)
      expect(mcpAllows(write('couper_connexion_mcp'), true, scope)).toBe(false)
    }
  })
  it('un accès hérité conserve les outils connus sans obtenir les nouveaux droits de développement', () => {
    expect(mcpAllows(write('prendre_demande_dev', 'admin'), true, 'mcp')).toBe(true)
    for (const name of ['reserver_ticket_dev', 'reprendre_demande_dev', 'signaler_blocage_dev', 'suivre_livraisons_dev']) {
      expect(mcpAllows(write(name, 'admin'), true, 'mcp')).toBe(false)
      expect(mcpConfirmed(name, true, 'mcp')).toBe(false)
      expect(mcpAllows(write(name, 'admin'), true, 'mcp:full')).toBe(true)
    }
  })
  it('aucun profil limité ne peut déléguer des effets ou écrire dans le fil', () => {
    for (const scope of ['mcp:read', 'mcp:draft', 'mcp:publish'] as const) {
      for (const name of ['parler_a_dalil', 'lien_de_confirmation', 'reprendre_travail', 'noter_au_fil', 'demandes_developpement'])
        expect(mcpAllows(read(name), true, scope)).toBe(false)
      expect(mcpAllows(read('etat_du_site'), true, scope)).toBe(true)
      expect(mcpAllows(write('arreter_le_site', 'admin'), true, scope)).toBe(false)
    }
  })
  it('distingue la correction, la publication et le pilotage, rétrogradation comprise', () => {
    expect(mcpAllows(write('creer_brouillon_lieu'), true, 'mcp:read')).toBe(false)
    expect(mcpAllows(write('modifier_brouillon'), false, 'mcp:draft')).toBe(true)
    const publish = write('publier_fiche', 'admin')
    expect(mcpAllows(publish, true, 'mcp:draft')).toBe(false)
    expect(mcpAllows(publish, true, 'mcp:publish')).toBe(true)
    expect(mcpAllows(publish, false, 'mcp:publish')).toBe(false)
    expect(mcpAllows(read('parler_a_dalil'), false, 'mcp:full')).toBe(false)
    expect(mcpAllows(read('parler_a_dalil'), true, 'mcp:full')).toBe(true)
    expect(mcpAllows(write('lancer_developpement', 'admin'), true, 'mcp:full')).toBe(true)
  })
})

it('refuse toute permission de l’équipe pour un rôle public ou inconnu', () => {
  for (const role of ['user', 'member', 'conseiller', '']) expect(choices(role, 'mcp')).toEqual([])
})
