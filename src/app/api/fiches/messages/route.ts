import { currentMember, espaceById } from '@/modules/membres'
import { canRequestPractitioner } from '@/modules/sante'
import { ficheMessages, postFicheMessage, type FicheTarget } from '@/modules/messages'
import { fail, json, payload } from '@/platform/http'
import { guard } from '@/platform/security/rateLimit'

/**
 * Échanges membre ↔ fiche (11 déc. 2026). Praticien : « Demandes de patients » (activées par le praticien, après un
 * rendez-vous honoré ; ni discussion, ni consultation). Établissement : messagerie activée par l’établissement.
 * `?c=practitioners|places&id=…` côté membre ; `&membre=…` côté professionnel (propriétaire de la fiche).
 */
type Fiche = { id: number; name?: string; slug?: string; owner?: unknown; messagingEnabled?: boolean | null }
const idOf = (v: unknown) => Number(v && typeof v === 'object' ? (v as { id?: unknown }).id : v)

async function context(req: Request) {
  const m = await currentMember()
  if (!m) return { error: fail('Non connecté.', 401) }
  const u = new URL(req.url)
  const c = u.searchParams.get('c')
  const id = Number(u.searchParams.get('id'))
  if ((c !== 'practitioners' && c !== 'places') || !id) return { error: fail('Requête invalide.') }
  const p = await payload()
  const doc = (await p.findByID({ collection: c, id, depth: 0, overrideAccess: true }).catch(() => null)) as Fiche | null
  if (!doc) return { error: fail('Fiche introuvable.', 404) }
  const other = Number(u.searchParams.get('membre')) || null
  if (other && idOf(doc.owner) !== m.id) return { error: fail('Accès refusé.', 403) }
  return { m, target: { collection: c, id } as FicheTarget, doc, memberId: other ?? m.id, side: (other ? 'pro' : 'member') as 'pro' | 'member' }
}

export async function GET(req: Request) {
  const x = await context(req)
  if ('error' in x) return x.error
  const msgs = await ficheMessages(x.target, x.memberId, x.side)
  return json({ messages: msgs.map((d) => ({ id: d.id, mine: d.from === x.side, from: d.from, body: d.body, at: d.at })) })
}

export async function POST(req: Request) {
  const x = await context(req)
  if ('error' in x) return x.error
  const limited = await guard('message', 120, 3600, `m${x.m.id}`)
  if (limited) return limited
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const p = await payload()
  let notify: { to: string; ficheName: string; href: string } | null = null
  if (x.side === 'member') {
    const allowed = x.target.collection === 'practitioners' ? await canRequestPractitioner(x.m.id, x.target.id) : Boolean(x.doc.messagingEnabled)
    if (!allowed) return fail('Messagerie désactivée.', 403)
    const owner = x.doc.owner ? ((await p.findByID({ collection: 'members', id: idOf(x.doc.owner), depth: 0, overrideAccess: true }).catch(() => null)) as { email?: string } | null) : null
    if (owner?.email) notify = { to: owner.email, ficheName: String(x.doc.name ?? ''), href: `/espace-pro/activite?fiche=${x.target.collection}:${x.target.id}` }
  } else {
    // Le professionnel répond : il n’écrit jamais le premier (sinon un compte pro pourrait écrire à n’importe quel membre).
    if (!(await ficheMessages(x.target, x.memberId, 'pro')).some((d) => d.from === 'member')) return fail('Conversation introuvable.', 404)
    const client = (await p.findByID({ collection: 'members', id: x.memberId, depth: 0, overrideAccess: true }).catch(() => null)) as { email?: string } | null
    if (client?.email && (await espaceById(x.memberId)).notifs.msg) notify = { to: client.email, ficheName: String(x.doc.name ?? ''), href: x.target.collection === 'practitioners' ? '/mon-compte/rendez-vous' : `/adresses/${x.doc.slug ?? ''}` }
  }
  const r = await postFicheMessage({ target: x.target, memberId: x.memberId, from: x.side, body: String(b.body ?? ''), notify })
  return 'error' in r && r.error ? fail(r.error, r.status) : json(r, 201)
}
