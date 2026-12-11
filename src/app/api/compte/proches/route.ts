import { cleanProche, currentMember, saveEspace } from '@/modules/membres'
import { fail, json } from '@/platform/http'
import { guard } from '@/platform/security/rateLimit'

/** Mes proches : ajout (POST) et retrait (DELETE { id }). Ils servent au choix « Pour » des rendez-vous. */
export async function POST(req: Request) {
  const m = await currentMember()
  if (!m) return fail('Non connecté.', 401)
  const limited = await guard('espace', 120, 3600, `m${m.id}`)
  if (limited) return limited
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const p = cleanProche(b, `p${Date.now().toString(36)}`)
  if ('error' in p) return fail(p.error)
  const next = await saveEspace(m.id, (e) => ({ ...e, proches: [...e.proches, p].slice(0, 20) }))
  return json({ ok: true, proches: next.proches }, 201)
}

export async function DELETE(req: Request) {
  const m = await currentMember()
  if (!m) return fail('Non connecté.', 401)
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const next = await saveEspace(m.id, (e) => ({ ...e, proches: e.proches.filter((x) => x.id !== b.id) }))
  return json({ ok: true, proches: next.proches })
}
