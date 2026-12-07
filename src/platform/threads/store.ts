import type { Payload } from 'payload'

/**
 * Fils de travail : lecture et écriture ciblées (un fil = une ligne, jamais de relecture globale).
 * Un compte a au plus un fil « en cours » actif : le plus récent, modifié depuis moins de 7 jours.
 * Toute erreur est avalée par l’appelant : un fil ne bloque jamais une action.
 */
export type Memo = { role: 'user' | 'assistant' | 'tool'; text: string; at: string; channel: string }
export type Step = { kind: 'message' | 'reponse' | 'action' | 'brouillon' | 'confirmation' | 'reprise'; channel: string; text: string; ref?: string; link?: string }
export type Pending = { label: string; link: string; ref: string; at: string }
export type Thread = { id: number; user: number; title?: string | null; status: 'open' | 'done'; originChannel?: string | null; lastChannel?: string | null; steps?: (Step & { at?: string })[] | null; memory?: Memo[] | null; pending?: Pending[] | null; updatedAt?: string }

export const MAX_STEPS = 60
export const MAX_MEMORY = 20
export const ACTIVE_DAYS = 7

const userId = (u: unknown) => (typeof u === 'object' && u ? Number((u as { id: unknown }).id) : Number(u))
const now = () => new Date().toISOString()

/** Fil en cours du compte (créé s’il n’existe pas). */
export async function currentThread(payload: Payload, user: number, channel: string, title?: string): Promise<Thread> {
  const since = new Date(Date.now() - ACTIVE_DAYS * 864e5).toISOString()
  const r = await payload.find({ collection: 'work-threads' as never, where: { and: [{ user: { equals: user } }, { status: { equals: 'open' } }, { updatedAt: { greater_than: since } }] } as never, sort: '-updatedAt', limit: 1, depth: 0, overrideAccess: true })
  const found = r.docs[0] as unknown as Thread | undefined
  if (found) return { ...found, user: userId(found.user) }
  const doc = (await payload.create({ collection: 'work-threads' as never, overrideAccess: true, depth: 0, data: { user, status: 'open', title: (title ?? 'Nouveau travail').slice(0, 120), originChannel: channel, lastChannel: channel, steps: [], memory: [], pending: [] } as never })) as unknown as Thread
  return { ...doc, user: userId(doc.user) }
}

export async function getThread(payload: Payload, id: number): Promise<Thread | null> {
  const d = (await payload.findByID({ collection: 'work-threads' as never, id, depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Thread | null
  return d ? { ...d, user: userId(d.user) } : null
}

/** Ajoute une étape (et, au besoin, un message à la mémoire ou une confirmation en attente). */
export async function record(payload: Payload, thread: Thread, add: { step?: Step; memo?: Omit<Memo, 'at'>; pending?: Omit<Pending, 'at'>[]; title?: string; channel: string }): Promise<Thread> {
  const at = now()
  const steps = [...(thread.steps ?? []), ...(add.step ? [{ ...add.step, text: add.step.text.slice(0, 2000), at }] : [])].slice(-MAX_STEPS)
  const memory = [...(thread.memory ?? []), ...(add.memo ? [{ ...add.memo, text: add.memo.text.slice(0, 2000), at }] : [])].slice(-MAX_MEMORY)
  const pending = [...(thread.pending ?? []), ...(add.pending ?? []).map((p) => ({ ...p, at }))].filter((p, i, a) => a.findIndex((q) => q.ref === p.ref && q.label === p.label) === i).slice(-10)
  const data: Record<string, unknown> = { steps, memory, pending, lastChannel: add.channel }
  if (add.title && (!thread.title || thread.title === 'Nouveau travail')) data.title = add.title.slice(0, 120)
  const doc = (await payload.update({ collection: 'work-threads' as never, id: thread.id, data: data as never, depth: 0, overrideAccess: true })) as unknown as Thread
  return { ...doc, user: userId(doc.user) }
}

/**
 * Retire une confirmation en attente une fois faite (référence du bouton ou du lien), dans les fils de TOUS les comptes :
 * un brouillon préparé par Rad et publié par Saïd n’apparaît plus « à publier » dans la discussion de Rad.
 * Liens valables 7 jours : seuls les fils en cours modifiés depuis 8 jours sont relus.
 */
export async function clearPending(payload: Payload, ref: string): Promise<void> {
  const since = new Date(Date.now() - (ACTIVE_DAYS + 1) * 864e5).toISOString()
  const r = await payload.find({ collection: 'work-threads' as never, where: { and: [{ status: { equals: 'open' } }, { updatedAt: { greater_than: since } }] } as never, sort: '-updatedAt', limit: 50, depth: 0, overrideAccess: true })
  for (const t of r.docs as unknown as Thread[]) {
    const left = (t.pending ?? []).filter((p) => p.ref !== ref)
    if (left.length !== (t.pending ?? []).length) await payload.update({ collection: 'work-threads' as never, id: t.id, data: { pending: left } as never, depth: 0, overrideAccess: true })
  }
}

export async function closeThread(payload: Payload, id: number): Promise<void> {
  await payload.update({ collection: 'work-threads' as never, id, data: { status: 'done' } as never, depth: 0, overrideAccess: true })
}

/** Remet un fil en cours (il devient le fil actif du compte) et le renvoie. */
export async function resumeThread(payload: Payload, id: number, channel: string): Promise<Thread | null> {
  const t = await getThread(payload, id)
  if (!t) return null
  return record(payload, { ...t, status: 'open' }, { channel, step: { kind: 'reprise', channel, text: `Repris sur ${channel}.` } }).then(async (r) => {
    if (t.status !== 'open') await payload.update({ collection: 'work-threads' as never, id, data: { status: 'open' } as never, depth: 0, overrideAccess: true })
    return { ...r, status: 'open' as const }
  })
}

export async function listThreads(payload: Payload, user: number, limit = 10): Promise<Thread[]> {
  const r = await payload.find({ collection: 'work-threads' as never, where: { user: { equals: user } } as never, sort: '-updatedAt', limit, depth: 0, overrideAccess: true })
  return (r.docs as unknown as Thread[]).map((t) => ({ ...t, user: userId(t.user) }))
}

/** Une étape lisible pour l’agent ou pour l’humain qui reprend : « [telegram] action — texte ». */
export const stepLine = (s: Step & { at?: string }) => `${s.at ? `${s.at.slice(0, 16).replace('T', ' ')} ` : ''}[${s.channel}] ${s.kind}${s.ref ? ` ${s.ref}` : ''} — ${s.text}${s.link ? ` (${s.link})` : ''}`

/** Trace d’une action d’écriture dans le fil en cours du compte (appelée par l’exécuteur du registre). */
export async function traceAction(payload: Payload, user: number, channel: string, entry: { title: string; summary: string; ok: boolean; ref?: string | null; link?: string | null }): Promise<void> {
  const t = await currentThread(payload, user, channel, entry.title)
  await record(payload, t, { channel, step: { kind: entry.link ? 'brouillon' : 'action', channel, text: `${entry.ok ? '' : 'échec : '}${entry.title} — ${entry.summary}`, ref: entry.ref ?? undefined, link: entry.link ?? undefined }, pending: entry.ok && entry.ref && entry.link ? [{ label: `Publier ${entry.ref}`, link: entry.link, ref: entry.ref }] : [] })
}
