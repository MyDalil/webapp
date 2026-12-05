// @ts-nocheck — script de test local : les objets utilisateur sont simplifiés.
/**
 * Test du socle du dashboard (base locale uniquement) : rôles, verrous, audit.
 * Lancer : DALIL_DATABASE_URL=… pnpm tsx scripts/test-socle-dashboard.ts
 */
import { getPayload } from 'payload'
import config from '../src/payload.config'

const ok: string[] = []
const ko: string[] = []
const expect = (name: string, cond: boolean) => (cond ? ok : ko).push(name)
const refused = async (name: string, fn: () => Promise<unknown>) => {
  try {
    await fn()
    ko.push(`${name} (accepté à tort)`)
  } catch {
    ok.push(name)
  }
}

const run = async () => {
  const p = await getPayload({ config })
  if (!/localhost|127\.0\.0\.1|host=\/tmp/.test(process.env.DALIL_DATABASE_URL ?? '')) throw new Error('Base locale uniquement.')
  const mk = async (email: string, name: string, role: string) => {
    const u = await p.create({ collection: 'users', overrideAccess: true, data: { email, name, role: role as 'admin', password: 'Test-12345678' } })
    return { ...u, collection: 'users' as const }
  }
  const rad = await mk('rad@test.local', 'Rad', 'admin')
  const said = await mk('said@test.local', 'Saïd', 'admin')
  // Aucun patron encore : un admin peut désigner le premier.
  await p.update({ collection: 'users', id: said.id, data: { role: 'patron' }, user: rad, overrideAccess: false })
  const saidP = { ...said, role: 'patron' as const }
  await refused('un admin ne retire pas le rôle patron', () => p.update({ collection: 'users', id: said.id, data: { role: 'admin' }, user: rad, overrideAccess: false }))
  await refused('un admin ne se donne pas le rôle patron', () => p.update({ collection: 'users', id: rad.id, data: { role: 'patron' }, user: rad, overrideAccess: false }))

  const post = await p.create({ collection: 'telegram-posts', data: { title: 'Nouveautés', text: 'Salam' }, user: rad, overrideAccess: false })
  await refused('Rad ne programme pas sur le canal', () => p.update({ collection: 'telegram-posts', id: post.id, data: { status: 'scheduled' }, user: rad, overrideAccess: false }))
  const sched = await p.update({ collection: 'telegram-posts', id: post.id, data: { status: 'scheduled' }, user: saidP, overrideAccess: false })
  expect('Saïd programme sur le canal', sched.status === 'scheduled' && Number((sched.decidedBy as { id?: number })?.id ?? sched.decidedBy) === said.id)

  await refused('Rad ne change pas le canal Telegram', async () => {
    const g = await p.updateGlobal({ slug: 'controls', data: { telegramChannelId: '@x' }, user: rad, overrideAccess: false })
    if (g.telegramChannelId !== '@x') throw new Error('ignoré')
  })
  const g = await p.updateGlobal({ slug: 'controls', data: { killSwitch: 'stop', killSwitchReason: 'test' }, user: rad, overrideAccess: false })
  expect('arrêt général horodaté et signé', g.killSwitchBy === 'Rad' && !!g.killSwitchAt)

  const { totalDocs } = await p.count({ collection: 'audit-log', overrideAccess: true })
  expect(`journal d’audit alimenté (${totalDocs} lignes)`, totalDocs >= 8)
  await refused('le journal refuse UPDATE en base', () => (p.db as unknown as { pool: { query: (q: string) => Promise<unknown> } }).pool.query('update audit_log set summary = $$x$$'))
  await refused('le journal refuse DELETE en base', () => (p.db as unknown as { pool: { query: (q: string) => Promise<unknown> } }).pool.query('delete from audit_log'))

  console.log(`\nOK (${ok.length})\n- ${ok.join('\n- ')}`)
  if (ko.length) console.log(`\nÉCHEC (${ko.length})\n- ${ko.join('\n- ')}`)
  process.exit(ko.length ? 1 : 0)
}
run().catch((e) => {
  console.error(e)
  process.exit(1)
})
