import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PayloadRequest } from 'payload'

vi.mock('server-only', () => ({}))
vi.mock('./context', async () => {
  class OpsError extends Error {}
  return {
    OpsError,
    requireRole: () => {},
    // Comme le vrai staffReq : l’identifiant d’action est réservé dans req.context.
    staffReq: async (_p: unknown, ctx: { actionId: string }) => ({ context: { channel: 'admin', actionId: ctx.actionId } }),
  }
})

const { audit } = await import('@/platform/audit/audit')
const { restoreFromTrash, restorePrevious } = await import('./restore')

// Identifiant neuf par test : le journal se souvient des identifiants déjà écrits dans ce processus.
let ctx: never
let n = 0
beforeEach(() => { ctx = { principal: { kind: 'staff', userId: 1, role: 'admin', name: 'Test' }, channel: 'admin', actionId: `action-${++n}`, lang: 'fr' } as never })
const current = () => (ctx as unknown as { actionId: string }).actionId
type Row = { action: string; actionId: string; target?: string }

/**
 * Payload simulé : `audit-log.actionId` unique (comme en base) ; une écriture déclenche
 * le hook d’audit réel (ligne « modification »), sauf si `hook` est faux (aucun changement).
 */
function fakePayload(hook = true) {
  const rows: Row[] = []
  const p = {
    config: { collections: [{ slug: 'practitioners', trash: true }, { slug: 'places', versions: { drafts: true } }, { slug: 'notes' }] },
    create: vi.fn(async ({ data }: { data: Row }) => {
      if (rows.some((r) => r.actionId === data.actionId)) throw new Error('Le champ suivant n’est pas valide : actionId')
      rows.push(data)
      return data
    }),
    update: vi.fn(async ({ collection, id, req }: { collection: string; id: number; req: PayloadRequest }) => {
      if (hook) await audit(p as never, req, { action: 'modification', summary: 'a modifié', target: collection, targetId: id })
      return { id }
    }),
    restoreVersion: vi.fn(async ({ collection, req }: { collection: string; req: PayloadRequest }) => {
      if (hook) await audit(p as never, req, { action: 'modification', summary: 'a modifié', target: collection, targetId: 7 })
      return {}
    }),
    findVersions: vi.fn(async () => ({ docs: [{ id: 'v2' }, { id: 'v1' }] })),
    find: vi.fn(async () => ({ docs: [{ changes: { phone: { avant: '0550', après: '0660' } } }] })),
  }
  return { p, rows }
}

let errors: ReturnType<typeof vi.spyOn>
beforeEach(() => { errors = vi.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => errors.mockRestore())

/** Deux lignes écrites : la modification porte l’identifiant de l’action, la restauration un identifiant neuf. */
function expectTwoLines(rows: Row[]) {
  expect(errors).not.toHaveBeenCalled()
  expect(rows.map((r) => r.action)).toEqual(['modification', 'restauration'])
  expect(rows[0].actionId).toBe(current())
  expect(rows[1].actionId).toMatch(/\S/)
  expect(rows[1].actionId).not.toBe(current())
}

describe('restauration : la ligne « restauration » du journal n’est jamais perdue', () => {
  it('corbeille : hook puis ligne de restauration, identifiants distincts', async () => {
    const { p, rows } = fakePayload()
    await expect(restoreFromTrash(p as never, { collection: 'practitioners', id: 7 }, ctx)).resolves.toEqual({ ok: true })
    expectTwoLines(rows)
  })
  it('version précédente (collection à versions)', async () => {
    const { p, rows } = fakePayload()
    await restorePrevious(p as never, { collection: 'places', id: 7 }, ctx)
    expectTwoLines(rows)
  })
  it('valeurs précédentes du journal (collection sans versions)', async () => {
    const { p, rows } = fakePayload()
    await restorePrevious(p as never, { collection: 'notes', id: 7 }, ctx)
    expectTwoLines(rows)
  })
  it('sans ligne de hook, la restauration porte l’identifiant de l’action', async () => {
    const { p, rows } = fakePayload(false)
    await restoreFromTrash(p as never, { collection: 'practitioners', id: 7 }, ctx)
    expect(errors).not.toHaveBeenCalled()
    expect(rows).toMatchObject([{ action: 'restauration', actionId: current() }])
  })
})
