import { currentMember, myAgendaLinks, myPractitioner, practitionerAgenda, saveMyPractitioner } from '@/modules/sante'
import { fail, json } from '@/platform/http'

export async function GET() {
  const member = await currentMember()
  if (!member) return fail('Non connecté.', 401)
  const practitioner = await myPractitioner(member)
  // La note interne de l’équipe n’est jamais renvoyée au praticien.
  const { internalNote: _n, verifiedBy: _v, ...safe } = (practitioner ?? {}) as unknown as Record<string, unknown>
  return json({ practitioner: practitioner ? safe : null, agenda: await practitionerAgenda(member), calendar: practitioner ? await myAgendaLinks(practitioner) : null })
}

export async function PUT(req: Request) {
  const member = await currentMember()
  if (!member) return fail('Non connecté.', 401)
  const r = await saveMyPractitioner(member, await req.json().catch(() => ({})))
  return 'error' in r ? fail(r.error, r.status) : json({ practitioner: r })
}
