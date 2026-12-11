import { currentMember, recordHistory, saveEspace } from '@/modules/membres'
import { fail, json } from '@/platform/http'

/** Historique : ajout d’une recherche ou d’une fiche vue (membre connecté, historique activé) ; effacement. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  if (b.k !== 'search' && b.k !== 'view') return fail('Requête invalide.')
  await recordHistory({ k: b.k, text: String(b.text ?? ''), href: String(b.href ?? '') })
  return json({ ok: true })
}

export async function DELETE(req: Request) {
  const m = await currentMember()
  if (!m) return fail('Non connecté.', 401)
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  await saveEspace(m.id, (e) => ({ ...e, history: typeof b.id === 'string' ? e.history.filter((h) => h.id !== b.id) : [] }))
  return json({ ok: true })
}
