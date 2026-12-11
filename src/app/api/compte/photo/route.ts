import { currentMember } from '@/modules/membres'
import { fail, json, payload } from '@/platform/http'
import { guard } from '@/platform/security/rateLimit'
import { cleanImage, readFile } from '@/platform/storage/images'
import { savePublicPhoto } from '@/platform/storage/upload'

/** Photo de profil du membre (Paramètres › Mon profil) : remplace la précédente. */
export async function POST(req: Request) {
  const m = await currentMember()
  if (!m) return fail('Non connecté.', 401)
  const limited = await guard('upload', 20, 3600, `m${m.id}`)
  if (limited) return limited
  const file = await readFile((await req.formData().catch(() => null))?.get('file') ?? null)
  if (!file) return fail('Choisissez une photo.')
  const c = cleanImage(file)
  if ('error' in c) return fail(c.error)
  const p = await payload()
  const previous = m.photo && typeof m.photo === 'object' ? m.photo.id : m.photo
  const media = await savePublicPhoto(p, c, { alt: `Photo de ${m.firstName}`, uploadedBy: m.id })
  await p.update({ collection: 'members', id: m.id, data: { photo: media.id }, overrideAccess: true })
  if (previous) await p.delete({ collection: 'media', id: previous, overrideAccess: true }).catch(() => {})
  return json({ ok: true, url: (media as { sizes?: { thumb?: { url?: string } }; url?: string }).sizes?.thumb?.url ?? (media as { url?: string }).url ?? null })
}
