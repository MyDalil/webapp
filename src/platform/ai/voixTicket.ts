import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * Laissez-passer d’une dictée : la limite de débit (écrite en base) est vérifiée une fois, au premier envoi ; les
 * envois suivants de la même phrase présentent ce jeton signé, court et lié au visiteur.
 */
export const TICKET_MS = 60_000
const sign = (secret: string, body: string) => createHmac('sha256', secret).update(`voix:${body}`).digest('base64url').slice(0, 32)
export const newTicket = (secret: string, who: string, now = Date.now()) => {
  const exp = now + TICKET_MS
  return `${exp}.${sign(secret, `${exp}:${who}`)}`
}
export function validTicket(secret: string, who: string, ticket: string | null, now = Date.now()): boolean {
  const [exp, mac] = (ticket ?? '').split('.')
  if (!secret || !mac || !(Number(exp) > now) || Number(exp) > now + TICKET_MS) return false
  const good = Buffer.from(sign(secret, `${exp}:${who}`))
  const got = Buffer.from(mac)
  return good.length === got.length && timingSafeEqual(good, got)
}
