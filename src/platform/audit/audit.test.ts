import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PayloadRequest } from 'payload'
import { audit } from './audit'
import { wasAudited } from './used'

type Row = { actionId: string; action: string }

/** Journal simulé : `actionId` unique, comme en base. `taken` = identifiants déjà en base (autre processus). */
function fakePayload(taken: string[] = []) {
  const rows: Row[] = []
  const create = vi.fn(async ({ data }: { data: Row }) => {
    if (taken.includes(data.actionId) || rows.some((r) => r.actionId === data.actionId)) throw new Error('Le champ suivant n’est pas valide : actionId')
    rows.push(data)
    return data
  })
  return { p: { create } as never, rows, create }
}
const req = (actionId?: string) => ({ context: { channel: 'admin', ...(actionId ? { actionId } : {}) } }) as unknown as PayloadRequest

let errors: ReturnType<typeof vi.spyOn>
beforeEach(() => { errors = vi.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => errors.mockRestore())

describe('audit : aucune ligne perdue, un identifiant d’action par ligne', () => {
  it('la première ligne consomme l’identifiant réservé ; la suivante en prend un neuf', async () => {
    const { p, rows } = fakePayload()
    const r = req('act-a')
    await audit(p, r, { action: 'modification', summary: 'x' })
    await audit(p, r, { action: 'restauration', summary: 'y' })
    expect(rows.map((x) => x.actionId)[0]).toBe('act-a')
    expect(rows[1].actionId).not.toBe('act-a')
    expect(r.context.actionId).toBeUndefined()
    expect(wasAudited('act-a')).toBe(true)
    expect(errors).not.toHaveBeenCalled()
  })
  it('même identifiant réservé dans deux requêtes de la même action (staffReq + contexte d’action)', async () => {
    const { p, rows, create } = fakePayload()
    await audit(p, req('act-b'), { action: 'modification', summary: 'x' })
    await audit(p, req('act-b'), { action: 'modification', summary: 'y' })
    await audit(p, undefined, { action: 'restaurer_corbeille', summary: 'z', actionId: 'act-b' })
    expect(rows).toHaveLength(3)
    expect(new Set(rows.map((x) => x.actionId)).size).toBe(3)
    expect(create).toHaveBeenCalledTimes(3) // aucun essai refusé : le registre évite le doublon
    expect(errors).not.toHaveBeenCalled()
  })
  it('identifiant déjà en base (autre processus, nouvel essai) : la ligne passe avec un identifiant neuf', async () => {
    const { p, rows } = fakePayload(['act-c'])
    const id = await audit(p, undefined, { action: 'publier_fiche', summary: 'x', actionId: 'act-c' })
    expect(rows).toHaveLength(1)
    expect(rows[0].actionId).toBe(id)
    expect(id).not.toBe('act-c')
    expect(errors).not.toHaveBeenCalled()
  })
  it('base indisponible : l’action ne casse pas, l’erreur est notée une fois par essai', async () => {
    const p = { create: vi.fn(async () => { throw new Error('connexion perdue') }) } as never
    await expect(audit(p, req('act-d'), { action: 'x', summary: 'x' })).resolves.toMatch(/\S/)
    expect(errors).toHaveBeenCalledTimes(1)
  })
})
