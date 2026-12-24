import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ciState, inspectJob, monitorJobs, requiredChecks } from './monitor'

const mock = vi.hoisted(() => ({
  jobs: vi.fn(), recover: vi.fn(), sync: vi.fn(), verify: vi.fn(), api: vi.fn(),
  messages: vi.fn(), reservations: new Set<string>(),
}))
vi.mock('server-only', () => ({}))
vi.mock('@/platform/controls/Controls', () => ({ getControls: async () => ({}) }))
vi.mock('@/platform/http', () => ({ payload: async () => ({}) }))
vi.mock('@/platform/security/rateLimit', () => ({
  hit: async (_: string, key: string) => mock.reservations.has(key) ? 1 : (mock.reservations.add(key), 0),
  release: async (_: string, key: string) => mock.reservations.delete(key),
}))
vi.mock('@/platform/telegram/notify', () => ({ recipientChatIds: async () => ['a', 'b'] }))
vi.mock('@/platform/telegram/send', () => ({ telegramApi: mock.messages }))
vi.mock('./github', () => ({ githubRepo: () => 'MyDalil/webapp', verifiedPull: mock.verify }))
vi.mock('./queue', () => ({ activeJobs: mock.jobs, recoverLaunch: mock.recover, syncJob: mock.sync }))

const sha = 'a'.repeat(40)
const url = 'https://github.com/MyDalil/webapp/pull/42'
const job = { id: 1, tentativeDev: 1, attenteMac: false, statut: 'pr-ouverte', marker: 'm', titre: 'privé', prUrl: url, issue: 41, blocage: null, updatedAt: new Date().toISOString() }
const pr = { html_url: url, state: 'open', head: { sha } }
const green = requiredChecks.map((name) => ({ name, conclusion: 'success', app: { slug: 'github-actions' } }))
const json = (body: unknown) => Response.json(body)

beforeEach(() => {
  vi.resetAllMocks()
  mock.reservations.clear()
  vi.stubGlobal('fetch', mock.api)
  mock.jobs.mockResolvedValue([job])
  mock.sync.mockResolvedValue(job)
  mock.messages.mockResolvedValue({ ok: true })
  mock.verify.mockResolvedValue(pr)
  mock.api.mockImplementation(async () => json({ check_runs: green }))
})
afterEach(() => vi.unstubAllGlobals())

describe('Suivi de livraison', () => {
  it('exige les deux contrôles GitHub réussis de la révision exacte', async () => {
    expect(ciState(green)).toBe('ready')
    expect(ciState([green[0], { ...green[1], app: { slug: 'autre' } }])).toBe('pending')
    expect(ciState([{ ...green[1], conclusion: 'cancelled' }])).toBe('failed')
    expect((await inspectJob(job))?.code).toBe('revue-' + sha)
    expect(mock.api.mock.calls[0][0]).toContain('/commits/' + sha + '/check-runs')
  })
  it('indique comment lever un blocage sans divulguer la demande', async () => {
    mock.api.mockResolvedValue(json({ check_runs: [{ ...green[1], conclusion: 'failure' }] }))
    const e = await inspectJob(job)
    expect(e?.code).toBe('tests-' + sha)
    expect(e?.text).not.toContain(job.titre)
    expect(e?.link).toBe(url + '/checks')
  })
  it('ne croit ni une fermeture sans fusion ni une URL non vérifiée', async () => {
    mock.verify.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...pr, state: 'closed' })
    expect((await inspectJob(job))?.code).toBe('verification')
    expect((await inspectJob(job))?.code).toBe('fermee')
    expect(mock.api).not.toHaveBeenCalled()
  })
  it('attend une heure pour un agent silencieux et récupère les tickets incertains en lecture', async () => {
    const next = Date.parse(job.updatedAt) + 3600001
    expect(await inspectJob({ ...job, statut: 'a-coder' })).toBeNull()
    expect((await inspectJob({ ...job, statut: 'a-coder' }, next))?.code).toBe('prise')
    mock.recover.mockResolvedValue({ doc: { statut: 'proposee' } })
    expect((await inspectJob({ ...job, statut: 'proposee' }, next))?.code).toBe('issue')
    mock.sync.mockResolvedValue({ prUrl: null })
    expect((await inspectJob({ ...job, statut: 'en-cours' }, next))?.code).toBe('silence')
  })
  it('vérifie la Preview sur le commit fusionné et le compte Vercel', async () => {
    const merge = 'b'.repeat(40), creator = { login: 'vercel[bot]' }
    const deployment = { id: 9, environment: 'Preview', sha: merge, creator }
    mock.verify.mockResolvedValue({ ...pr, merged_at: job.updatedAt, merge_commit_sha: merge })
    mock.api.mockResolvedValueOnce(json([{ ...deployment, sha }])).mockResolvedValueOnce(json([{ ...deployment, creator: { login: 'autre' } }]))
      .mockResolvedValueOnce(json([deployment])).mockResolvedValueOnce(json([{ state: 'success', creator }]))
      .mockResolvedValueOnce(json([deployment])).mockResolvedValueOnce(json([{ state: 'failure', creator }]))
    expect(await inspectJob(job)).toBeNull()
    expect(await inspectJob(job)).toBeNull()
    expect((await inspectJob(job))?.code).toBe('preview-' + merge)
    expect((await inspectJob(job))?.code).toBe('vercel-' + merge)
  })
  it('ne double pas l’alerte et reprend pour le seul destinataire en échec', async () => {
    mock.messages.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false })
    expect((await monitorJobs()).erreurs).toBe(1)
    expect((await monitorJobs()).alertes).toBe(1)
    expect((await monitorJobs()).alertes).toBe(0)
    expect(mock.messages.mock.calls.map((c) => c[1].chat_id)).toEqual(['a', 'b', 'b'])
  })
  it('prévient le second compte même si le premier a bloqué le bot', async () => {
    mock.messages.mockResolvedValueOnce({ ok: false })
    expect(await monitorJobs()).toMatchObject({ alertes: 1, erreurs: 1 })
    expect(mock.messages.mock.calls.map((c) => c[1].chat_id)).toEqual(['a', 'b'])
  })
  it('signale à nouveau le même motif après une reprise autorisée', async () => {
    mock.sync.mockResolvedValue({ prUrl: null, blocage: 'tests' })
    expect((await monitorJobs()).alertes).toBe(2)
    mock.jobs.mockResolvedValue([{ ...job, tentativeDev: 2 }])
    expect((await monitorJobs()).alertes).toBe(2)
  })
  it('reste silencieux à vide et signale une perte de visibilité GitHub', async () => {
    mock.jobs.mockResolvedValueOnce([])
    expect(await monitorJobs()).toEqual({ demandes: 0, erreurs: 0, alertes: 0 })
    expect(mock.api).not.toHaveBeenCalled()
    mock.api.mockRejectedValue(new Error('interne'))
    expect((await monitorJobs()).alertes).toBe(2)
    expect(mock.messages.mock.calls[0][1].text).toContain('Suivi GitHub indisponible')
  })
})
