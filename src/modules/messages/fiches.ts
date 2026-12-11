import 'server-only'
import { payload as getPayload } from '@/platform/http'
import { SITE, esc, layout, send } from '@/platform/mail'

/** Échanges membre ↔ fiche (praticien, établissement). Les droits d’écrire sont vérifiés par l’appelant (règles métier). */
export type FicheTarget = { collection: 'practitioners' | 'places'; id: number }
export type FicheMessage = { id: number; from: 'member' | 'pro' | 'system'; body: string; at: string; read: boolean }
export type FicheThread = { target: FicheTarget; memberId: number; last: string; at: string; unread: number; from: string }

const idOf = (v: unknown) => Number(v && typeof v === 'object' ? (v as { id?: unknown }).id : v)
type Row = { id: number; targetCollection: string; targetId: string; member: unknown; from: string; body: string; readAt?: string | null; createdAt: string }

/** Conversations d’un membre (côté membre) et des fiches qu’il gère (côté pro). */
export async function ficheThreads(memberId: number, owned: FicheTarget[] = []): Promise<{ asMember: FicheThread[]; asPro: FicheThread[] }> {
  const p = await getPayload()
  const or: Record<string, unknown>[] = [{ member: { equals: memberId } }, ...owned.map((t) => ({ and: [{ targetCollection: { equals: t.collection } }, { targetId: { equals: String(t.id) } }] }))]
  const { docs } = await p.find({ collection: 'fiche-messages' as never, where: { or } as never, sort: '-createdAt', depth: 0, limit: 1000, overrideAccess: true })
  const ownedKeys = new Set(owned.map((t) => `${t.collection}:${t.id}`))
  const asMember = new Map<string, FicheThread>()
  const asPro = new Map<string, FicheThread>()
  for (const d of docs as unknown as Row[]) {
    const target = { collection: d.targetCollection as FicheTarget['collection'], id: Number(d.targetId) }
    const mid = idOf(d.member)
    const key = `${d.targetCollection}:${d.targetId}:${mid}`
    const sides: [Map<string, FicheThread>, 'member' | 'pro'][] = []
    if (mid === memberId) sides.push([asMember, 'member'])
    if (ownedKeys.has(`${d.targetCollection}:${d.targetId}`)) sides.push([asPro, 'pro'])
    for (const [map, me] of sides) {
      const t = map.get(key) ?? { target, memberId: mid, last: d.body, at: d.createdAt, unread: 0, from: d.from }
      if (!d.readAt && d.from !== me && d.from !== 'system') t.unread++
      map.set(key, t)
    }
  }
  return { asMember: [...asMember.values()], asPro: [...asPro.values()] }
}

/** Messages d’une conversation ; marque lus ceux de l’autre côté. */
export async function ficheMessages(target: FicheTarget, memberId: number, viewer: 'member' | 'pro'): Promise<FicheMessage[]> {
  const p = await getPayload()
  const { docs } = await p.find({ collection: 'fiche-messages' as never, where: { and: [{ targetCollection: { equals: target.collection } }, { targetId: { equals: String(target.id) } }, { member: { equals: memberId } }] } as never, sort: 'createdAt', depth: 0, limit: 500, overrideAccess: true })
  const rows = docs as unknown as Row[]
  const unread = rows.filter((r) => !r.readAt && r.from !== viewer && r.from !== 'system')
  if (unread.length) await p.update({ collection: 'fiche-messages' as never, where: { id: { in: unread.map((r) => r.id) } } as never, data: { readAt: new Date().toISOString() } as never, overrideAccess: true }).catch(() => null)
  return rows.map((r) => ({ id: r.id, from: r.from as FicheMessage['from'], body: r.body, at: r.createdAt, read: Boolean(r.readAt) || unread.some((u) => u.id === r.id) }))
}

/** Nouveau message ; email au destinataire (si `notify`). */
export async function postFicheMessage(input: { target: FicheTarget; memberId: number; from: 'member' | 'pro'; body: string; notify?: { to: string; ficheName: string; href: string } | null }) {
  const body = input.body.replace(/\s+\n/g, '\n').trim().slice(0, 2000)
  if (!body) return { error: 'Écrivez votre message.' as string, status: 400 }
  const p = await getPayload()
  const doc = await p.create({ collection: 'fiche-messages' as never, data: { targetCollection: input.target.collection, targetId: String(input.target.id), member: input.memberId, from: input.from, body } as never, overrideAccess: true })
  if (input.notify) await ficheMessageMail(input.notify.to, input.notify.ficheName, input.notify.href).catch(() => {})
  return { ok: true as const, id: (doc as { id: number }).id }
}

/** Texte réduit à l’utile (décision de Rad, 11 déc. 2026) : titre et bouton repris des emails de messages existants (annonces, services). */
export const ficheMessageMail = (to: string, ficheName: string, href: string) =>
  send(to, `Nouveau message — ${ficheName}`, layout('Vous avez un nouveau message.', `<p>Un nouveau message vous attend dans DALIL au sujet de <b>${esc(ficheName)}</b>.</p>`, { label: 'Lire le message', href: `${SITE}${href}` }))

/** Suppression du compte : ses messages de fiche. */
export async function deleteFicheMessages(memberId: number) {
  const p = await getPayload()
  await p.delete({ collection: 'fiche-messages' as never, where: { member: { equals: memberId } } as never, overrideAccess: true }).catch(() => null)
}
