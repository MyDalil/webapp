import { describe, expect, it } from 'vitest'
import type { AccessArgs, FieldAccessArgs } from 'payload'
import { ClaimDocuments, Claims } from './claimsCollection'
import { Leads } from './leadsCollection'
import { Payments } from './Payments'

const adminReq = { user: { id: 17, collection: 'users', role: 'admin' } }
const memberReq = { user: { id: 28, collection: 'members', kind: 'pro' } }
const anonReq = { user: null }

describe('Séparation des droits de paiement et de dossier', () => {
  it.each([ClaimDocuments, Payments])('réserve la lecture de $slug aux administrateurs', async (collection) => {
    const read = collection.access!.read!
    expect(await read({ req: anonReq } as AccessArgs)).toBe(false)
    expect(await read({ req: memberReq } as AccessArgs)).toBe(false)
    expect(await read({ req: adminReq } as AccessArgs)).toBe(true)
  })

  it.each([Leads, Claims])('limite la lecture de $slug au compte demandeur', async (collection) => {
    const read = collection.access!.read!
    expect(await read({ req: memberReq } as AccessArgs)).toEqual({ member: { equals: 28 } })
    expect(await read({ req: anonReq } as AccessArgs)).toBe(false)
  })

  it('réserve la note d’équipe aux administrateurs, y compris dans un dossier du membre', async () => {
    const note = Claims.fields.find((f) => 'name' in f && f.name === 'note')
    if (!note || !('access' in note) || !note.access?.read) throw new Error('Droit de lecture explicite requis pour la note interne.')
    expect(await note.access.read({ req: memberReq } as FieldAccessArgs)).toBe(false)
    expect(await note.access.read({ req: adminReq } as FieldAccessArgs)).toBe(true)
  })
})
