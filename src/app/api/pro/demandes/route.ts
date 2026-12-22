import { currentMember } from '@/modules/membres'
import { setLeadStatus } from '@/modules/pros'
import { fail, json } from '@/platform/http'
import { guard } from '@/platform/security/rateLimit'

/** État d’une demande reçue par un établissement : { id, status: 'nouveau' | 'transmis' | 'traite' } (propriétaire de la fiche seulement). */
export async function POST(req: Request) {
  const m = await currentMember()
  if (!m) return fail('Non connecté.', 401)
  const limited = await guard('espace', 120, 3600, `m${m.id}`)
  if (limited) return limited
  const body = (await req.json().catch(() => ({}))) as { id?: unknown; status?: unknown }
  const r = await setLeadStatus(m, Number(body.id), body.status)
  return 'error' in r ? fail(r.error, r.status) : json(r)
}
