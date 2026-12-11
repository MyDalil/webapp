import { currentMember, setWaitlist } from '@/modules/sante'
import { fail, json } from '@/platform/http'

/** Liste d’attente d’un rendez-vous : { on: boolean } (patient connecté, rendez-vous à 3 jours ou plus). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const member = await currentMember()
  if (!member) return fail('Non connecté.', 401)
  const body = await req.json().catch(() => ({}))
  const r = await setWaitlist(member, Number((await params).id), body.on === true)
  return 'error' in r ? fail(r.error, r.status) : json(r)
}
