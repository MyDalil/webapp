import { book, currentMember, myAppointments } from '@/modules/sante'
import { fail, json } from '@/platform/http'
import { guard } from '@/platform/security/rateLimit'

export async function GET() {
  const member = await currentMember()
  if (!member) return fail('Non connecté.', 401)
  return json({ appointments: await myAppointments(member) })
}

export async function POST(req: Request) {
  const limited = await guard('rdv', 20, 3600)
  if (limited) return limited
  const body = await req.json().catch(() => ({}))
  const r = await book({
    slug: String(body.praticien ?? ''),
    start: String(body.start ?? ''),
    mode: body.mode === 'visio' ? 'visio' : 'cabinet',
    reason: typeof body.reason === 'string' ? body.reason : undefined,
    consent: body.consent === true,
    replaces: Number(body.replaces) || undefined,
    motif: typeof body.motif === 'string' ? body.motif : undefined,
    forName: typeof body.pour === 'string' ? body.pour : undefined,
    procheConsent: body.accordProche === true,
  })
  return 'error' in r ? fail(r.error, r.status) : json(r, 201)
}
