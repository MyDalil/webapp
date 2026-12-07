import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ActionContext } from '@/platform/actions/types'

vi.mock('server-only', () => ({}))
// Base en mémoire : seulement ce que le fil de travail utilise (find par compte et état, create, update, findByID).
type Row = Record<string, unknown> & { id: number }
const rows = new Map<number, Row>()
let seq = 0
let clock = Date.parse('2026-12-04T09:00:00Z')
const fake = {
  find: async ({ where, limit }: { where: { user?: { equals: number }; and?: Record<string, { equals?: unknown }>[] }; limit: number }) => {
    const conds = where.and ?? [where as Record<string, { equals?: unknown }>]
    const docs = [...rows.values()]
      .filter((r) => conds.every((c) => Object.entries(c).every(([k, v]) => (v.equals === undefined ? true : r[k] === v.equals))))
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      .slice(0, limit)
    return { docs }
  },
  create: async ({ data }: { data: Record<string, unknown> }) => {
    const r = { ...data, id: ++seq, updatedAt: new Date(clock++).toISOString() } as Row
    rows.set(r.id, r)
    return r
  },
  update: async ({ id, data }: { id: number; data: Record<string, unknown> }) => {
    const r = { ...rows.get(id)!, ...data, updatedAt: new Date(clock++).toISOString() } as Row
    rows.set(id, r)
    return r
  },
  findByID: async ({ id }: { id: number }) => rows.get(id) ?? null,
}
vi.mock('@/platform/http', () => ({ payload: async () => fake }))
const mirror = vi.fn(async (..._a: unknown[]) => 1)
vi.mock('@/platform/telegram/notify', () => ({ mirrorToOwner: (...a: unknown[]) => mirror(...a), MIRROR_LABEL: { mcp: '🤖 IA (MCP)' } }))

const { threadActions } = await import('./actions')
const { clearPending, currentThread, record, traceAction } = await import('./store')
const act = (n: string) => threadActions.find((a) => a.name === n)!
const ctx = (channel: string, userId = 1, role: 'patron' | 'editor' = 'patron'): ActionContext => ({ principal: { kind: 'staff', userId, role, name: 'Saïd' }, channel: channel as never, actionId: 'a', lang: 'fr' })

beforeEach(() => {
  rows.clear()
  seq = 0
  process.env.REMOTE_SIGNING_SECRET = 'test-secret-0123456789abcdef0123456789'
})

describe('continuité multi-canal : le travail appartient au compte, pas au chat', () => {
  it('commencé sur Telegram → listé et repris par une IA (MCP) → lien de confirmation signé', async () => {
    const t = await currentThread(fake as never, 1, 'telegram', 'Signalement Mairie de Batna')
    await record(fake as never, t, { channel: 'telegram', memo: { role: 'user', text: 'Corrige la mairie de Batna', channel: 'telegram' } })
    await traceAction(fake as never, 1, 'telegram', { title: 'Traiter un signalement', summary: 'Brouillon places-11008', ok: true, ref: 'places-11008', link: 'https://www.mydalil.com/api/confirmer?d=x' })

    const list = (await act('mes_travaux_en_cours').run({}, ctx('mcp'))) as { total: number; fils: { id: number; commenceSur: string; enAttente: { ref: string }[] }[] }
    expect(list.total).toBe(1)
    expect(list.fils[0].commenceSur).toBe('telegram')
    expect(list.fils[0].enAttente.map((p) => p.ref)).toEqual(['places-11008'])

    const resumed = (await act('reprendre_travail').run({ id: list.fils[0].id }, ctx('mcp'))) as { dernierCanal: string; conversation: string[]; etapes: string[] }
    expect(resumed.dernierCanal).toBe('mcp')
    expect(resumed.conversation.join('\n')).toContain('[telegram] Équipe : Corrige la mairie de Batna')
    expect(resumed.etapes.at(-1)).toContain('Repris sur mcp')

    const link = (await act('lien_de_confirmation').run({ action: 'publier_fiche', collection: 'places', id: 11008 }, ctx('mcp'))) as { lien: string }
    expect(link.lien).toMatch(/\/api\/confirmer\?d=/)
  })
  it('et l’inverse : commencé dans une IA, repris sur Telegram ; le fil d’un autre compte est refusé à un rédacteur', async () => {
    const t = await currentThread(fake as never, 2, 'mcp', 'Newsletter')
    const back = (await act('reprendre_travail').run({ id: t.id }, ctx('telegram', 2, 'editor'))) as { commenceSur: string; dernierCanal: string }
    expect(back).toMatchObject({ commenceSur: 'mcp', dernierCanal: 'telegram' })
    await expect(act('voir_travail').run({ id: t.id }, ctx('telegram', 3, 'editor'))).rejects.toThrow(/autre compte/)
  })
  it('/oubli : le fil est clos, la conversation suivante repart d’un fil neuf', async () => {
    const t = await currentThread(fake as never, 1, 'telegram', 'A')
    await act('terminer_travail').run({}, ctx('telegram'))
    const next = await currentThread(fake as never, 1, 'telegram', 'B')
    expect(next.id).not.toBe(t.id)
  })
  it('noter_au_fil : l’échange d’une IA externe entre dans le fil commun et part sur Telegram', async () => {
    mirror.mockClear()
    const r = (await act('noter_au_fil').run({ resume: 'Rad demande les fiches sans téléphone à Oran ; 12 trouvées.', ia: 'Claude<script>' }, ctx('mcp'))) as { summary: string; fil: number }
    expect(r.summary).toContain('recopié sur Telegram')
    const seen = (await act('voir_travail').run({ id: r.fil }, ctx('telegram'))) as { conversation: string[] }
    expect(seen.conversation.at(-1)).toBe('[mcp] DALIL : Claudescript : Rad demande les fiches sans téléphone à Oran ; 12 trouvées.')
    expect(mirror).toHaveBeenCalledWith(fake, 1, [{ text: '🤖 IA (MCP) · Claudescript : Rad demande les fiches sans téléphone à Oran ; 12 trouvées.' }])
    await expect(act('noter_au_fil').run({ resume: '   ' }, ctx('mcp'))).rejects.toThrow('Résumé vide')
    await expect(act('noter_au_fil').run({ resume: 'x' }, { ...ctx('mcp'), principal: { kind: 'public' } })).rejects.toThrow('équipe')
  })
  it('chacun ses discussions : Saïd et Rad (patrons) ont chacun leur fil ; l’un lit celui de l’autre sans le reprendre ni le clore', async () => {
    const rad = await currentThread(fake as never, 1, 'telegram', 'Fiches Oran')
    const said = await currentThread(fake as never, 2, 'mcp', 'Canal Telegram')
    expect(rad.id).not.toBe(said.id)
    const mine = (await act('mes_travaux_en_cours').run({}, ctx('mcp', 1))) as { fils: { id: number }[] }
    expect(mine.fils.map((f) => f.id)).toEqual([rad.id])
    await expect(act('voir_travail').run({ id: said.id }, ctx('telegram', 1))).resolves.toMatchObject({ id: said.id })
    await expect(act('reprendre_travail').run({ id: said.id }, ctx('telegram', 1))).rejects.toThrow(/propres discussions/)
    await expect(act('terminer_travail').run({ id: said.id }, ctx('telegram', 1))).rejects.toThrow(/propres discussions/)
    expect((await currentThread(fake as never, 2, 'mcp')).id).toBe(said.id)
  })
  it('publication faite par l’autre patron : la demande en attente disparaît aussi du fil de celui qui l’a préparée', async () => {
    await traceAction(fake as never, 1, 'mcp', { title: 'Créer un brouillon', summary: 'ok', ok: true, ref: 'places-12', link: 'https://www.mydalil.com/api/confirmer?d=x' })
    await clearPending(fake as never, 'places-12')
    const rad = await currentThread(fake as never, 1, 'mcp')
    expect(rad.pending).toEqual([])
  })
})
