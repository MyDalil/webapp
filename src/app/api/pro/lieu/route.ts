import { currentMember } from '@/modules/membres'
import { savePlace } from '@/modules/pros'
import { fail, json } from '@/platform/http'
import { guard } from '@/platform/security/rateLimit'

/** Ma fiche d’établissement (propriétaire) : modifications enregistrées en brouillon, publiées par l’équipe. */
export async function PUT(req: Request) {
  const m = await currentMember()
  if (!m) return fail('Non connecté.', 401)
  const limited = await guard('espace', 120, 3600, `m${m.id}`)
  if (limited) return limited
  const id = Number(new URL(req.url).searchParams.get('id'))
  const r = await savePlace(m, id, (await req.json().catch(() => ({}))) as Record<string, unknown>)
  return 'error' in r ? fail(r.error, r.status) : json(r)
}
