import { randomUUID } from 'node:crypto'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { PgDialect } from '@payloadcms/db-postgres/drizzle/pg-core'
import type { SQL } from '@payloadcms/db-postgres/drizzle'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ActionContext } from '@/platform/actions/types'
import { createRunner } from '@/platform/actions/run'
import { toolOf } from '@/platform/actions/mcp'
import { up } from '@/migrations/20261224_231000_dev_idempotence'
import { DemandesDev } from './DemandesDev'
import { devActions } from './actions'
import { activeJobs, approvedJob, recoverLaunch, syncJob } from './queue'
import { verifiedPull } from './github'

vi.mock('server-only', () => ({}))
vi.mock('@/platform/access', () => ({ isStaff: vi.fn(), isAdmin: vi.fn() }))
vi.mock('@/platform/http', () => ({ payload: async () => ({ db: { drizzle: { execute } } }) }))
vi.mock('@payloadcms/db-postgres', async () => ({ sql: (await import('@payloadcms/db-postgres/drizzle')).sql }))

// Les vraies requêtes et contraintes de la file, dans une base éphémère. On adapte uniquement
// les casts, paramètres, intervalles et ALTER multiples de PostgreSQL à SQLite.
let db: DatabaseSync
const dialect = new PgDialect()
function execute(statement: SQL) {
  const { sql, params } = dialect.sqlToQuery(statement)
  const query = sql.replace(/::(int|float8|text)/g, '').replace(/\$\d+/g, '?')
    .replace("now() - interval '7 days'", "datetime('now', '-7 days')")
    .replace("now() - interval '1 hour'", "strftime('%Y-%m-%dT%H:%M:%fZ','now', '-1 hour')")
  if (query.includes('ALTER TABLE')) {
    db.exec(query.replace(/,\s*ADD COLUMN/g, '; ALTER TABLE demandes_dev ADD COLUMN'))
    return { rows: [] }
  }
  return { rows: db.prepare(query).all(...params as SQLInputValue[]) }
}

const repo = 'Exemple/annuaire'
const api = `https://api.github.com/repos/${repo}`
const root = `https://github.com/${repo}`
const ticket = { titre: 'Besoin privé', description: 'Corriger le filtre des villes.', criteres: 'Ville correcte' }
const owner: ActionContext = { channel: 'mcp', principal: { kind: 'staff', role: 'admin', userId: 7, name: 'Compte privé' }, lang: 'fr', actionId: '1', confirmed: true }
const other: ActionContext = { ...owner, principal: { kind: 'staff', role: 'patron', userId: 8, name: 'Compte distinct' } }
const run = createRunner({ actions: () => devActions, audit: async () => {}, notify: async () => {} })
const action = (name: string, input: unknown, ctx = owner) => run(name, input, { ...ctx, actionId: randomUUID() })
const propose = (input = ticket, ctx = owner) => action('proposer_developpement', input, ctx)
const launch = () => action('lancer_developpement', { id: 1 })
const claim = (ctx = owner) => action('prendre_demande_dev', { id: 1, par: 'codex' }, ctx)
const deliver = (n: number, ctx = owner) => action('livrer_demande_dev', { id: 1, pr: `${root}/pull/${n}` }, ctx)
const pull = (n: number) => ({
  number: n, html_url: `${root}/pull/${n}`, state: 'open', body: 'Demande DALIL n° 1\nCloses #52',
  base: { ref: 'preview', repo: { full_name: repo } }, head: { ref: 'dalil/dev-1', repo: { full_name: repo } },
})
const post = vi.fn((body: string) => Response.json({
  number: 52, html_url: `${root}/issues/52`, state: 'open', body, user: { id: 300 }, author_association: 'MEMBER', labels: [{ name: 'a-coder' }],
}))
const replies = vi.fn(() => Response.json([]))
const posted = vi.fn()
const fetchGh = vi.fn(async (url: string, init: RequestInit) => {
  if (url === 'https://api.github.com/user') return Response.json({ id: 300 })
  if (url === `${api}/issues` && init.method === 'POST') return post(JSON.parse(String(init.body)).body)
  if (url.startsWith(`${api}/issues?`)) return replies()
  if (url.startsWith(`${api}/pulls/`)) return Response.json(pull(Number(url.split('/').at(-1))))
  if (url === `${api}/issues/52/labels` || url === `${api}/issues/52/comments`) {
    posted(url)
    return Response.json({})
  }
  return new Response(null, { status: 404 })
})

beforeEach(async () => {
  vi.stubGlobal('fetch', fetchGh)
  vi.stubEnv('DALIL_GITHUB_TOKEN', 'fixture')
  vi.stubEnv('DALIL_GITHUB_REPO', repo)
  db = new DatabaseSync(':memory:')
  db.function('gen_random_uuid', () => randomUUID())
  db.function('now', () => new Date().toISOString())
  db.exec(`CREATE TABLE demandes_dev (
    id INTEGER PRIMARY KEY, titre TEXT NOT NULL, description TEXT NOT NULL, criteres TEXT,
    statut TEXT DEFAULT 'proposee' NOT NULL, prise_par TEXT, issue INTEGER, issue_url TEXT, pr_url TEXT,
    demandee_par TEXT, updated_at TEXT DEFAULT CURRENT_TIMESTAMP, created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`)
  await up({ db: { execute } } as never)
})
afterEach(() => {
  db.close()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('Demandes de développement', () => {
  it('ne retient aucun identifiant, statut lancé ou lien imposé par REST', async () => {
    const data = { ...ticket, id: 9, statut: 'a-coder', issue: 77, prUrl: 'faux', marqueur_dev: 'faux', demandeePar: 'faux' }
    const guard = DemandesDev.hooks!.beforeValidate![0]
    expect(await guard({ data, operation: 'create' } as never)).toEqual({ ...ticket, statut: 'proposee' })
    const originalDoc = { ...ticket, statut: 'proposee' }
    expect(() => guard({ data, operation: 'update', originalDoc } as never)).toThrow('Seul le refus')
    expect(() => guard({ data: { titre: 'Ordre réécrit' }, operation: 'update', originalDoc } as never)).toThrow('figé')
    expect(await guard({ data, operation: 'update', originalDoc: { ...ticket, statut: 'a-coder' } } as never)).toEqual({})
    expect(await guard({ data: { statut: 'refusee' }, operation: 'update', originalDoc } as never)).toEqual({ statut: 'refusee' })
  })

  it('réserve la lecture et les opérations sur les demandes aux propriétaires, avec validation MCP pour le pilotage', async () => {
    const editor: ActionContext = { ...owner, principal: { kind: 'staff', role: 'editor', userId: 3, name: 'Rédacteur' } }
    for (const def of devActions.filter((a) => a.name !== 'proposer_developpement')) {
      await expect(action(def.name, {}, editor)).rejects.toMatchObject({ code: 'forbidden' })
      if (['lancer_developpement', 'reprendre_demande_dev'].includes(def.name))
        expect(toolOf(def).annotations).toMatchObject({ destructiveHint: true, openWorldHint: true })
    }
  })

  it('déduplique entre canaux et appels simultanés du même compte, sans confondre deux comptes', async () => {
    const results = await Promise.all([propose(), propose({ ...ticket, titre: `  ${ticket.titre} ` }, { ...owner, channel: 'telegram' }), propose()])
    expect(results).toEqual(expect.arrayContaining([expect.objectContaining({ ordre: 'dev-1', rejoue: false })]))
    expect(results.filter((r) => (r as { rejoue: boolean }).rejoue)).toHaveLength(2)
    expect(await propose(ticket, other)).toMatchObject({ rejoue: false })
    expect(db.prepare('SELECT id FROM demandes_dev').all()).toHaveLength(2)
  })

  it('refuse la réutilisation d’une clé explicite sur un autre contenu et tout lancement non autorisé', async () => {
    const data = { ...ticket, cleIdempotence: 'ordre-1' }
    await propose(data)
    await expect(propose({ ...data, titre: 'Différent' })).rejects.toMatchObject({ code: 'invalid_input' })
    await expect(action('lancer_developpement', { id: 1 }, { ...owner, confirmed: false })).rejects.toMatchObject({ code: 'forbidden' })
    await expect(action('lancer_developpement', { id: 1 }, { ...owner, principal: { kind: 'staff', role: 'editor', userId: 3, name: 'Rédacteur' } })).rejects.toMatchObject({ code: 'forbidden' })
    expect(fetchGh).not.toHaveBeenCalled()
  })

  it('n’émet qu’un POST concurrent et garde toutes les données privées hors de l’issue publique', async () => {
    await propose()
    await Promise.all([launch(), launch(), launch()])
    expect(await launch()).toMatchObject({ ok: true, rejoue: true, demande: { statut: 'a-coder' } })
    expect(post).toHaveBeenCalledTimes(1)
    const published = String(fetchGh.mock.calls.find(([url]) => url === `${api}/issues`)?.[1].body)
    for (const privateValue of [...Object.values(ticket), 'Compte privé']) expect(published).not.toContain(privateValue)
    const [{ marker }] = await activeJobs()
    expect(post.mock.calls[0][0].split('\n')[0]).toBe(`<!-- dalil-dev:v1:1:${marker} -->`)
    expect(await approvedJob(1, 52, marker)).toEqual(ticket)
    expect(await approvedJob(1, 53, marker)).toBeNull()
    expect(await approvedJob(1, 52, randomUUID())).toBeNull()
    db.exec("UPDATE demandes_dev SET titre = 'Modification après validation'")
    expect(await approvedJob(1, 52, marker)).toBeNull()
    await expect(claim()).rejects.toMatchObject({ code: 'forbidden' })
  })

  it('reprend un retour perdu par lecture du marqueur et de l’auteur, sans refaire de création', async () => {
    await propose()
    post.mockImplementationOnce(() => { throw new Error('Délai dépassé') })
    expect(await launch()).toMatchObject({ ok: false, etat: 'bloqué', demande: { statut: 'proposee' } })
    const body = post.mock.calls[0][0]
    const recorded = { number: 52, html_url: `${root}/issues/52`, body, state: 'open', user: { id: 300 }, author_association: 'MEMBER', labels: [{ name: 'a-coder' }] }
    replies.mockImplementationOnce(() => Response.json([{ ...recorded, user: { id: 301 } }, { ...recorded, body: `autre\n${body}` }]))
    expect(await launch()).toMatchObject({ ok: false, rejoue: true })
    replies.mockImplementationOnce(() => Response.json([recorded]))
    expect(await recoverLaunch(1)).toMatchObject({ doc: { statut: 'a-coder', issue: 52 } })
    expect(post).toHaveBeenCalledTimes(1)
  })

  it('refuse une proposition modifiée avant le clic signé', async () => {
    await propose()
    db.exec("UPDATE demandes_dev SET description = 'Autre demande'")
    expect(await launch()).toMatchObject({ ok: false, etat: 'bloqué' })
    expect(fetchGh).not.toHaveBeenCalled()
  })

  it('réserve une seule fois le ticket public à gh, même sans jeton Vercel, puis contrôle l’auteur en lecture publique', async () => {
    vi.stubEnv('DALIL_GITHUB_TOKEN', '')
    vi.stubEnv('DALIL_GITHUB_REPO', 'MyDalil/webapp')
    const agent: ActionContext = { ...owner, principal: Object.assign({}, owner.principal, { oauthScope: 'mcp:dev' }) }
    const reserve = () => action('reserver_ticket_dev', { id: 1, auteur: 300 }, agent)
    const pending = () => action('demandes_developpement', { statut: 'ouvertes' }, agent)
    await propose()
    await expect(reserve()).rejects.toMatchObject({ code: 'forbidden' })
    expect(await pending()).toMatchObject({ demandes: [] })
    expect(await launch()).toMatchObject({ ok: true, attenteMac: true, demande: { statut: 'proposee' } })
    expect(await launch()).toMatchObject({ ok: true, attenteMac: true, rejoue: true })
    expect(await activeJobs()).toMatchObject([{ attenteMac: true, tentativeDev: 1 }])
    const listed = await pending()
    expect(listed).toMatchObject({ demandes: [{ id: 1, attenteMac: true }] })
    expect(JSON.stringify(listed)).not.toContain(ticket.description)
    expect(fetchGh).not.toHaveBeenCalled()
    await expect(action('reserver_ticket_dev', { id: 1, auteur: 300 }, { ...owner, channel: 'telegram' })).rejects.toMatchObject({ code: 'forbidden' })
    const results = await Promise.all([reserve(), reserve()]) as { ticket?: { corps: string; titre: string } }[]
    const tickets = results.flatMap((r) => r.ticket ? [r.ticket] : [])
    expect(tickets).toHaveLength(1)
    expect(tickets[0].titre).toBe('Demande DALIL n° 1')
    expect(await activeJobs()).toMatchObject([{ attenteMac: false }])
    expect(await action('demandes_developpement', { statut: 'proposee' })).toMatchObject({
      demandes: [{ auteurGithub: 300, marqueurPublic: tickets[0].corps.split('\n')[0] }],
    })
    expect(JSON.stringify(results)).not.toContain(ticket.description)
    const issue = { number: 52, html_url: 'https://github.com/MyDalil/webapp/issues/52', body: tickets[0].corps, state: 'open', user: { id: 300 }, labels: [{ name: 'a-coder' }] }
    fetchGh.mockResolvedValueOnce(Response.json([{ ...issue, author_association: 'NONE' }]))
    expect(await reserve()).toMatchObject({ ok: false, rejoue: true })
    fetchGh.mockResolvedValueOnce(Response.json([{ ...issue, author_association: 'COLLABORATOR' }]))
    expect(await reserve()).toMatchObject({ ok: true, rejoue: true, demande: { statut: 'a-coder', issue: issue.html_url } })
    expect(JSON.stringify(await pending())).not.toContain(ticket.description)
    const pr = pull(43)
    const full_name = 'MyDalil/webapp'
    pr.base.repo.full_name = pr.head.repo.full_name = full_name
    pr.html_url = 'https://github.com/MyDalil/webapp/pull/43'
    fetchGh.mockResolvedValueOnce(Response.json(pr))
    expect(await verifiedPull({ id: 1, issue: 52 }, pr.html_url)).toMatchObject({ number: 43 })
    for (const [, init] of fetchGh.mock.calls) {
      expect(init.method).toBe('GET')
      expect(init.headers).not.toHaveProperty('authorization')
    }
  })

  it('ne fait aucun appel sans jeton vers un autre dépôt', async () => {
    vi.stubEnv('DALIL_GITHUB_TOKEN', '')
    await propose()
    expect(await launch()).toMatchObject({ ok: false, etat: 'bloqué' })
    expect(await verifiedPull({ id: 1, issue: 52 }, pull(42).html_url)).toBeNull()
    expect(fetchGh).not.toHaveBeenCalled()
  })

  it('autorise une reprise après un refus explicite, jamais après une réponse 5xx ambiguë', async () => {
    await propose()
    post.mockImplementationOnce(() => new Response(null, { status: 403 }))
    expect(await launch()).toMatchObject({ ok: false, cause: expect.stringContaining('403') })
    post.mockImplementationOnce(() => new Response(null, { status: 502 }))
    expect(await launch()).toMatchObject({ ok: false })
    expect(await launch()).toMatchObject({ ok: false })
    expect(post).toHaveBeenCalledTimes(2)
  })

  it('ne distribue les consignes qu’une fois et refuse les autres comptes, même lors d’un blocage', async () => {
    await propose()
    await launch()
    const claims = await Promise.all([claim(), claim()])
    expect(claims.filter((r) => (r as { consignes?: string }).consignes)).toHaveLength(1)
    expect(posted).toHaveBeenCalledTimes(1)
    await expect(claim(other)).rejects.toMatchObject({ code: 'invalid_input' })
    await expect(deliver(64, other)).rejects.toMatchObject({ code: 'forbidden' })
    const block = { id: 1, cause: 'tests' }
    await expect(action('signaler_blocage_dev', block, other)).rejects.toMatchObject({ code: 'forbidden' })
    expect(await action('signaler_blocage_dev', block)).toMatchObject({ etat: 'bloqué', cause: 'tests' })
    expect(await action('signaler_blocage_dev', block)).toMatchObject({ rejoue: true })
    expect(await activeJobs()).toMatchObject([{ blocage: 'tests' }])
    const deliveries = await Promise.all([deliver(64), deliver(64)])
    expect(deliveries.filter((r) => (r as { rejoue: boolean }).rejoue)).toHaveLength(1)
    expect(posted).toHaveBeenCalledTimes(2)
    expect(await activeJobs()).toMatchObject([{ statut: 'pr-ouverte', blocage: null }])
    await expect(deliver(65)).rejects.toMatchObject({ code: 'invalid_input' })
    fetchGh.mockResolvedValueOnce(Response.json({ ...pull(64), state: 'closed', merged_at: '2026-12-24T11:00:00Z' }))
    expect(await syncJob(1)).toMatchObject({ statut: 'terminee' })
    expect(await activeJobs()).toMatchObject([{ statut: 'terminee' }])
  })

  it('refuse les PR concurrentes, étrangères, sans référence exacte ou hors de la branche dédiée', async () => {
    const d = { id: 1, issue: 52 }
    expect(await verifiedPull(d, 'https://github.com/autre/depot/pull/42')).toBeNull()
    expect(fetchGh).not.toHaveBeenCalled()
    const pr = pull(42)
    for (const fake of [
      { ...pr, body: 'Demande DALIL n° 10\nCloses #52' },
      { ...pr, body: 'Demande DALIL n° 1\nCloses #521' },
      { ...pr, head: { ...pr.head, repo: { full_name: 'autre/depot' } } },
      { ...pr, head: { ...pr.head, ref: 'dalil/dev-2' } },
      { ...pr, base: { ...pr.base, ref: 'main' } },
    ]) {
      fetchGh.mockResolvedValueOnce(Response.json(fake))
      expect(await verifiedPull(d, pr.html_url)).toBeNull()
    }
    await propose()
    await launch()
    await claim()
    const results = await Promise.allSettled([deliver(42), deliver(43)])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1)
  })

  it('reprend explicitement la branche bloquée sans recréer d’issue ni accepter un ancien ordre', async () => {
    await propose()
    await launch()
    await claim()
    const block = { id: 1, cause: 'agent' }
    await action('signaler_blocage_dev', block)
    const resume = () => action('reprendre_demande_dev', { id: 1, tentative: 1 }, other)
    const reset = await resume()
    expect(reset).toMatchObject({ ok: true, rejoue: false, demande: { statut: 'a-coder', tentative: 2, branche: 'dalil/dev-1', blocage: null } })
    expect(reset).not.toHaveProperty('consignes')
    expect(await resume()).toMatchObject({ ok: true, rejoue: true })
    await expect(claim()).rejects.toMatchObject({ code: 'invalid_input' })
    expect(await action('prendre_demande_dev', { id: 1, par: 'codex', tentative: 2 }, other)).toMatchObject({ ok: true, rejoue: false, consignes: expect.any(String) })
    await expect(action('signaler_blocage_dev', block, other)).rejects.toMatchObject({ code: 'forbidden' })
    await expect(deliver(64)).rejects.toMatchObject({ code: 'forbidden' })
    await action('signaler_blocage_dev', { ...block, tentative: 2 }, other)
    await expect(resume()).rejects.toMatchObject({ code: 'invalid_input' })
    expect(await action('livrer_demande_dev', { id: 1, pr: `${root}/pull/64`, tentative: 2 }, other)).toMatchObject({ ok: true })
    expect(post).toHaveBeenCalledTimes(1)
  })

  it('ne remet en file un agent silencieux qu’après une heure et sur décision de propriétaire', async () => {
    await propose()
    await launch()
    await claim()
    const input = { id: 1, tentative: 1 }
    const resume = (ctx = owner) => action('reprendre_demande_dev', input, ctx)
    await expect(resume()).rejects.toMatchObject({ code: 'invalid_input' })
    db.exec("UPDATE demandes_dev SET updated_at = '2020-01-01T00:00:00Z'")
    await expect(resume({ ...owner, agent: true })).rejects.toMatchObject({ code: 'forbidden' })
    await expect(resume({ ...owner, principal: Object.assign({}, owner.principal, { oauthScope: 'mcp:dev' }) })).rejects.toMatchObject({ code: 'forbidden' })
    expect(await resume({ ...owner, channel: 'telegram' })).toMatchObject({ ok: true, demande: { statut: 'a-coder', tentative: 2 } })
    expect(await activeJobs()).toMatchObject([{ tentativeDev: 2 }])
  })
})
