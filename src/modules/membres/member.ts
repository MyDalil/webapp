import 'server-only'
import { headers as nextHeaders } from 'next/headers'
import type { Member } from '@/payload-types'
import { payload as getPayload } from '@/platform/http'
import { sessionPresente } from './sessionPresente'

/** Compte public connecté (null sinon). Partagé par les métiers via `@/modules/membres`. */
export async function currentMember(): Promise<Member | null> {
  const headers = await nextHeaders()
  if (!sessionPresente(headers)) return null
  const p = await getPayload()
  const { user } = await p.auth({ headers })
  return user && (user as { collection?: string }).collection === 'members' ? (user as unknown as Member) : null
}
