import { currentMember } from '@/modules/membres'
import { addFichePhoto, coverFichePhoto, isFicheCollection, removeFichePhoto } from '@/modules/pros'
import { fail, json } from '@/platform/http'
import { guard } from '@/platform/security/rateLimit'
import { readFile } from '@/platform/storage/images'

/** Photos d’une fiche du compte pro : ajout (POST, fichier), retrait (DELETE), couverture (PATCH). `fiche` = « collection:id ». */
const parse = (v: unknown) => {
  const [c, id] = String(v ?? '').split(':')
  return isFicheCollection(c) && Number(id) > 0 ? { c, id: Number(id) } : null
}

export async function POST(req: Request) {
  const m = await currentMember()
  if (!m) return fail('Non connecté.', 401)
  const limited = await guard('upload', 20, 3600, `m${m.id}`)
  if (limited) return limited
  const form = await req.formData().catch(() => null)
  const f = parse(form?.get('fiche'))
  if (!f) return fail('Fiche introuvable.', 404)
  const r = await addFichePhoto(m, f.c, f.id, await readFile(form?.get('file') ?? null), { logo: form?.get('role') === 'logo' })
  return 'error' in r ? fail(r.error, r.status) : json(r, 201)
}

export async function DELETE(req: Request) {
  const m = await currentMember()
  if (!m) return fail('Non connecté.', 401)
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const f = parse(b.fiche)
  if (!f) return fail('Fiche introuvable.', 404)
  const r = await removeFichePhoto(m, f.c, f.id, Number(b.media))
  return 'error' in r ? fail(r.error, r.status) : json(r)
}

export async function PATCH(req: Request) {
  const m = await currentMember()
  if (!m) return fail('Non connecté.', 401)
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const f = parse(b.fiche)
  if (!f) return fail('Fiche introuvable.', 404)
  const r = await coverFichePhoto(m, f.c, f.id, Number(b.cover))
  return 'error' in r ? fail(r.error, r.status) : json(r)
}
