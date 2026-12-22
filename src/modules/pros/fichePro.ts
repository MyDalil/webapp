import 'server-only'
import type { Member } from '@/payload-types'
import { payload as getPayload } from '@/platform/http'
import { cleanImage } from '@/platform/storage/images'
import { savePublicPhoto } from '@/platform/storage/upload'
import { PHOTO_RULES } from '@/platform/referentiel/horaires'
import { planOf } from './subscriptions'
import { getPricing } from './pricing'
import { imageSize, isFicheCollection, isLeadState, photoQuotaFor, type FicheCollection, type LeadState } from './ficheRules'

/**
 * Espace pro (11 déc. 2026) : fiche du compte connecté, photos (critères Google Business Profile, quota par formule
 * réglé dans /admin › Tarifs professionnels) et modifications d’un établissement (enregistrées en brouillon :
 * la publication reste à l’équipe, règle « publier = administrateur »).
 */
type Doc = Record<string, unknown> & { id: number }
const idOf = (v: unknown) => Number(v && typeof v === 'object' ? (v as { id?: unknown }).id : v)
const fail = (error: string, status = 400) => ({ error, status })

export async function ownedFiche(member: Member, collection: FicheCollection, id: number): Promise<{ doc: Doc } | { error: string; status: number }> {
  const p = await getPayload()
  const doc = (await p.findByID({ collection, id, depth: 1, overrideAccess: true, ...(collection === 'places' ? { draft: true } : {}) }).catch(() => null)) as Doc | null
  if (!doc || idOf(doc.owner) !== member.id) return fail('Fiche introuvable.', 404)
  return { doc }
}

export async function photoQuota(collection: FicheCollection, id: number) {
  const [plan, pricing] = await Promise.all([planOf(collection, String(id)), getPricing()])
  return { plan, max: photoQuotaFor(plan, (pricing as { photoQuota?: Record<string, number | null> } | null)?.photoQuota) }
}

const photoIds = (doc: Doc) => ((doc.photos as unknown[]) ?? []).map(idOf).filter(Boolean)

async function writePhotos(collection: FicheCollection, id: number, ids: number[]) {
  const p = await getPayload()
  await p.update({ collection, id, data: { photos: ids } as never, overrideAccess: true, ...(collection === 'places' ? { draft: true } : {}) })
}

/** Ajoute une photo (JPG ou PNG, 250 × 250 px au moins), dans la limite de la formule. */
export async function addFichePhoto(member: Member, collection: FicheCollection, id: number, file: Buffer | null, opts: { logo?: boolean } = {}) {
  const o = await ownedFiche(member, collection, id)
  if ('error' in o) return o
  const doc = o.doc
  if (!file) return fail('Choisissez une photo.')
  const size = imageSize(file)
  if (!size) return fail('Format JPG ou PNG.')
  if (size.width < PHOTO_RULES.minSide || size.height < PHOTO_RULES.minSide) return fail('Résolution minimale 250 × 250 px.')
  if (file.length < PHOTO_RULES.minBytes) return fail('Taille entre 10 Ko et 5 Mo.')
  const ids = photoIds(doc)
  if (opts.logo && collection === 'places') {
    const c = cleanImage(file)
    if ('error' in c) return fail(c.error)
    const p = await getPayload()
    const media = await savePublicPhoto(p, c, { alt: `Logo de ${String(doc.name ?? '')}`, uploadedBy: member.id })
    await p.update({ collection: 'places', id, data: { logo: media.id } as never, overrideAccess: true, draft: true })
    return { ok: true as const, id: media.id }
  }
  const { max } = await photoQuota(collection, id)
  if (ids.length >= max) return fail(max === 1 ? '1 photo avec la formule Gratuit.' : `${max} photos au plus.`, 409)
  const c = cleanImage(file)
  if ('error' in c) return fail(c.error)
  const p = await getPayload()
  const media = await savePublicPhoto(p, c, { alt: String(doc.name ?? doc.displayName ?? 'Photo'), uploadedBy: member.id })
  await writePhotos(collection, id, [...ids, media.id])
  return { ok: true as const, id: media.id }
}

/** Retire une photo de la fiche (le fichier reste dans la médiathèque, contrôlée par l’équipe). */
export async function removeFichePhoto(member: Member, collection: FicheCollection, id: number, mediaId: number) {
  const o = await ownedFiche(member, collection, id)
  if ('error' in o) return o
  const doc = o.doc
  await writePhotos(collection, id, photoIds(doc).filter((x) => x !== mediaId))
  return { ok: true as const }
}

/** Photo de couverture = la première. */
export async function coverFichePhoto(member: Member, collection: FicheCollection, id: number, mediaId: number) {
  const o = await ownedFiche(member, collection, id)
  if ('error' in o) return o
  const doc = o.doc
  const ids = photoIds(doc)
  if (!ids.includes(mediaId)) return fail('Photo introuvable.', 404)
  await writePhotos(collection, id, [mediaId, ...ids.filter((x) => x !== mediaId)])
  return { ok: true as const }
}

/** Champs d’un établissement modifiables par son propriétaire (brouillon, publié par l’équipe). */
const PLACE_FIELDS = ['nameAr', 'nameEn', 'intro', 'address', 'phone', 'email', 'website', 'instagram', 'facebook', 'hours', 'specialHours', 'languages', 'messagingEnabled'] as const

export async function savePlace(member: Member, id: number, body: Record<string, unknown>) {
  const o = await ownedFiche(member, 'places', id)
  if ('error' in o) return o
  const data: Record<string, unknown> = {}
  for (const k of PLACE_FIELDS) if (k in body) data[k] = body[k]
  const p = await getPayload()
  try {
    await p.update({ collection: 'places', id, data: data as never, overrideAccess: true, draft: true })
    return { ok: true as const }
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Enregistrement impossible.')
  }
}

/** Change l’état d’une demande (devis, préinscription, rappel) : seul le propriétaire de la fiche visée le peut. */
export async function setLeadStatus(member: Member, id: number, status: unknown): Promise<{ ok: true; status: LeadState } | { error: string; status: number }> {
  if (!isLeadState(status)) return fail('Action impossible.')
  const p = await getPayload()
  const lead = (await p.findByID({ collection: 'leads', id, depth: 0, overrideAccess: true }).catch(() => null)) as { targetCollection?: string; targetId?: string; status?: string } | null
  if (!lead || lead.status === 'spam' || !isFicheCollection(lead.targetCollection)) return fail('Demande introuvable.', 404)
  const o = await ownedFiche(member, lead.targetCollection, Number(lead.targetId))
  if ('error' in o) return fail('Demande introuvable.', 404)
  if (lead.status !== status) await p.update({ collection: 'leads', id, data: { status }, overrideAccess: true })
  return { ok: true, status }
}
