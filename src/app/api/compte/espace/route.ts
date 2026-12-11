import { currentMember, patchEspace, saveEspace } from '@/modules/membres'
import { renameAuthor } from '@/modules/annonces'
import { clean, fail, json, payload } from '@/platform/http'
import { guard } from '@/platform/security/rateLimit'

/**
 * Réglages du tableau de bord particulier : préférences, notifications, nom affiché sur les annonces, profil
 * (prénom, nom, téléphone). « Newsletter DALIL » = l’abonnement existant (collection `subscribers`).
 */
export async function PATCH(req: Request) {
  const m = await currentMember()
  if (!m) return fail('Non connecté.', 401)
  const limited = await guard('espace', 120, 3600, `m${m.id}`)
  if (limited) return limited
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const p = await payload()
  const profile = (b.profile ?? null) as Record<string, unknown> | null
  if (profile) {
    const firstName = clean(profile.firstName, 80)
    if (!firstName) return fail('Prénom obligatoire.')
    await p.update({ collection: 'members', id: m.id, data: { firstName, lastName: clean(profile.lastName, 80) || m.lastName, phone: clean(profile.phone, 30) || m.phone }, overrideAccess: true })
  }
  const next = await saveEspace(m.id, (e) => patchEspace(e, b))
  if (typeof b.displayName === 'string') await renameAuthor(m, next.displayName)
  const news = ((b.notifs ?? {}) as Record<string, unknown>).news
  if (typeof news === 'boolean') {
    const email = m.email.toLowerCase()
    const found = (await p.find({ collection: 'subscribers', where: { email: { equals: email } }, limit: 1, depth: 0, overrideAccess: true })).docs[0]
    const now = new Date().toISOString()
    if (found) await p.update({ collection: 'subscribers', id: found.id, data: news ? { confirmedAt: found.confirmedAt ?? now, unsubscribedAt: null } : { unsubscribedAt: now }, overrideAccess: true })
    else if (news) await p.create({ collection: 'subscribers', data: { email, source: 'compte', confirmedAt: now }, overrideAccess: true })
  }
  return json({ ok: true, espace: next })
}
