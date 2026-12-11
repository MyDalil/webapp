import { currentMember, setAttendance } from '@/modules/sante'
import { fail, json } from '@/platform/http'
import { guard } from '@/platform/security/rateLimit'

/** Présence d’un rendez-vous passé : { status: 'no_show' | 'completed' } (praticien titulaire de l’agenda seulement). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const member = await currentMember()
  if (!member) return fail('Non connecté.', 401)
  const limited = await guard('rdv-presence', 120, 3600, `m${member.id}`)
  if (limited) return limited
  const body = await req.json().catch(() => ({}))
  if (body.status !== 'no_show' && body.status !== 'completed') return fail('Action impossible.')
  const r = await setAttendance(member, Number((await params).id), body.status)
  return 'error' in r ? fail(r.error, r.status) : json(r)
}
