import { isMinor } from '@/platform/referentiel/conformite'
import { currentMember, deleteMyAccount } from '@/modules/sante'
import { deleteClassifiedsData } from '@/modules/annonces'
import { deleteServicesData } from '@/modules/services'
import { espaceOf } from '@/modules/membres'
import { deleteFicheMessages } from '@/modules/messages'
import { fail, json } from '@/platform/http'

/** Compte connecté (pour l’en-tête et le cercle d’inscription). */
export async function GET() {
  const m = await currentMember()
  const wilaya = Number((m as { space?: { profile?: { wilaya?: unknown } } } | null)?.space?.profile?.wilaya) || null
  // Proches (prénoms) : choix « Pour » de la prise de rendez-vous ; apparence : thème du tableau de bord.
  const e = m ? espaceOf(m as { space?: unknown }) : null
  return json({ member: m ? { firstName: m.firstName, kind: m.kind, verified: Boolean(m._verified), gender: m.gender ?? null, wilaya, proches: e!.proches.map((x) => x.firstName), mineurs: e!.proches.filter((x) => isMinor(x.birthDate)).map((x) => x.firstName), look: e!.prefs.look } : null })
}

/** Suppression définitive du compte, de ses rendez-vous, demandes de service, annonces, messages et avis. */
export async function DELETE() {
  const m = await currentMember()
  if (!m) return fail('Non connecté.', 401)
  await deleteServicesData(m)
  await deleteClassifiedsData(m)
  await deleteFicheMessages(m.id)
  await deleteMyAccount(m)
  return json({ ok: true })
}
