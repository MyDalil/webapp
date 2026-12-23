import 'server-only'
import type { Payload } from 'payload'
import type { Appointment, Media, Member, Practitioner } from '@/payload-types'
import { payload as getPayload } from '@/platform/http'
import { currentMember, espaceOf } from '@/modules/membres'
import { createVideoRoom, videoEnabled, videoToken, videoWindow } from '@/platform/video'
import { algiersDate, isBookable, slotsBetween, type Mode } from './availability'
import { bookingCancelled, bookingConfirmed, bookingReminder, bookingToPractitioner, waitlistSlotFreed } from './emails'
import { specialtyLabel } from './specialties'
import { siteSecret } from '@/platform/security/siteSecret'
import { agendaLinks, icsCalendar, validAgendaToken, type CalEvent } from './calendar'
import { SITE } from '@/platform/mail'
import { APPOINTMENT_RETENTION_MONTHS, isMinor, retentionLimit } from '@/platform/referentiel/conformite'
import { localize } from '@/platform/i18n/content'
import { attendanceOpen, type Attendance } from './attendance'

export type BookingError = { error: string; status: number }
const fail = (error: string, status = 400): BookingError => ({ error, status })

export { currentMember }

const photoUrl = (m: number | Media | null | undefined) => (m && typeof m === 'object' ? (m.sizes?.thumb?.url ?? m.url ?? null) : null)

export type PractitionerCard = {
  /** Numéro de la fiche : permet à l’équipe (bot) de la modifier ou de la supprimer. */
  id: number
  slug: string
  name: string
  title: string | null
  specialties: string[]
  city: string
  wilaya: string | null
  address: string | null
  modes: Mode[]
  languages: string[]
  fee: string | null
  photo: string | null
  verified: boolean
  demo: boolean
  next: string | null
}

const card = (p: Practitioner, next: string | null): PractitionerCard => ({
  id: p.id,
  slug: p.slug ?? String(p.id),
  name: p.name,
  title: p.title ?? (p.specialties?.[0] ? specialtyLabel(p.specialties[0]) : null),
  specialties: (p.specialties ?? []) as string[],
  city: p.city,
  wilaya: p.wilaya ?? null,
  address: p.address ?? null,
  modes: bookableModes(p),
  languages: (p.languages ?? []) as string[],
  fee: p.fee ?? null,
  photo: photoUrl(p.photo),
  verified: Boolean(p.identityVerified) && (p.diplomas ?? []).some((d) => d.verified),
  demo: Boolean(p.demo),
  next,
})

/** Modes réellement réservables : la visio attend le choix du fournisseur. */
export const bookableModes = (p: Pick<Practitioner, 'modes'>): Mode[] => ((p.modes ?? []) as Mode[]).filter((m) => m === 'cabinet' || videoEnabled())

/** Rendez-vous confirmés qui touchent la période : intervalles complets (début et fin), pour exclure tout chevauchement. */
async function takenStarts(p: Payload, practitionerId: number, from: Date, to: Date) {
  const { docs } = await p.find({
    collection: 'appointments',
    overrideAccess: true,
    depth: 0,
    limit: 2000,
    pagination: false,
    where: { and: [{ practitioner: { equals: practitionerId } }, { status: { equals: 'confirmed' } }, { end: { greater_than: from.toISOString() } }, { start: { less_than: to.toISOString() } }] },
  })
  return docs.map((d) => ({ start: new Date(d.start).toISOString(), end: new Date(d.end).toISOString() }))
}

/** Créneaux libres d’un praticien sur `days` jours à partir d’une date d’Alger. */
export async function freeSlots(practitioner: Practitioner, fromDate: string, days: number, mode?: Mode, minutes?: number | null) {
  const p = await getPayload()
  const from = new Date(`${fromDate}T00:00:00+01:00`)
  const to = new Date(from.getTime() + (days + 1) * 864e5)
  const taken = await takenStarts(p, practitioner.id, from, to)
  const modes = bookableModes(practitioner)
  return slotsBetween({ ...(practitioner as never as object), durationMinutes: minutes ?? null } as never, fromDate, days, taken, new Date(), mode).map((d) => ({
    date: d.date,
    slots: d.slots.map((s) => ({ ...s, modes: s.modes.filter((m) => modes.includes(m)) })).filter((s) => s.modes.length),
  }))
}

/** Premier créneau libre dans les 30 prochains jours. */
async function nextFree(practitioner: Practitioner) {
  const days = await freeSlots(practitioner, algiersDate(new Date()), 30)
  return days.find((d) => d.slots.length)?.slots[0]?.start ?? null
}

/** Premier créneau libre de quelques praticiens (liste de propositions de la recherche) : id → date ISO, ou rien. */
export async function nextFreeSlots(ids: string[]): Promise<Record<string, string>> {
  if (!ids.length) return {}
  const p = await getPayload()
  const { docs } = await p.find({ collection: 'practitioners', where: { and: [{ id: { in: ids.slice(0, 4) } }, { status: { equals: 'published' } }] }, depth: 0, limit: 4, overrideAccess: true })
  const out: Record<string, string> = {}
  await Promise.all(docs.map(async (d) => {
    const start = await nextFree(d as Practitioner).catch(() => null)
    if (start) out[String(d.id)] = start
  }))
  return out
}

export async function getPractitioner(slug: string, lang?: 'fr' | 'en' | 'ar'): Promise<Practitioner | null> {
  const p = await getPayload()
  const { docs } = await p.find({ collection: 'practitioners', where: { and: [{ slug: { equals: slug } }, { status: { equals: 'published' } }] }, depth: 1, limit: 1, overrideAccess: true })
  return localize(docs[0] ?? null, 'practitioners', lang, p)
}

/** Plan du site : praticiens publiés seulement (fiches de démonstration exclues). */
export async function getPractitionerSitemap(): Promise<{ slug: string; updatedAt: string }[]> {
  const p = await getPayload()
  const { docs } = await p.find({ collection: 'practitioners', where: { and: [{ status: { equals: 'published' } }, { demo: { not_equals: true } }] }, depth: 0, pagination: false, select: { slug: true, updatedAt: true }, overrideAccess: true })
  return docs.flatMap((d) => (d.slug ? [{ slug: d.slug, updatedAt: d.updatedAt }] : []))
}

export async function searchPractitioners(q: { specialty?: string; wilaya?: string; mode?: string; language?: string; text?: string }): Promise<PractitionerCard[]> {
  const p = await getPayload()
  const and: Record<string, unknown>[] = [{ status: { equals: 'published' } }]
  if (q.specialty) and.push({ specialties: { in: [q.specialty] } })
  if (q.wilaya) and.push({ wilaya: { equals: q.wilaya } })
  if (q.mode) and.push({ modes: { in: [q.mode] } })
  if (q.language) and.push({ languages: { in: [q.language] } })
  if (q.text) and.push({ or: [{ name: { like: q.text } }, { city: { like: q.text } }, { cabinetName: { like: q.text } }] })
  const { docs } = await p.find({ collection: 'practitioners', where: { and } as never, depth: 1, limit: 200, overrideAccess: true, sort: 'name' })
  const cards = await Promise.all(docs.map(async (d) => card(d, await nextFree(d))))
  // Les praticiens disponibles le plus tôt d’abord, puis les autres.
  return cards.sort((a, b) => (a.next ?? '9999').localeCompare(b.next ?? '9999'))
}

export const toCard = (p: Practitioner) => card(p, null)

/** Réserver (ou déplacer, si `replaces` est fourni) un créneau. */
export async function book(input: { slug: string; start: string; mode: Mode; reason?: string; consent: boolean; replaces?: number; motif?: string; forName?: string; procheConsent?: boolean }): Promise<{ id: number } | BookingError> {
  const member = await currentMember()
  if (!member) return fail('Connectez-vous pour réserver.', 401)
  if (!member._verified) return fail('Confirmez d’abord votre adresse email (lien reçu à l’inscription).', 403)
  if (!input.consent) return fail('Merci d’accepter la transmission de vos informations au praticien.')
  const practitioner = await getPractitioner(input.slug)
  if (!practitioner) return fail('Praticien introuvable.', 404)
  if (!bookableModes(practitioner).includes(input.mode)) return fail('Ce type de consultation n’est pas disponible.')
  const start = new Date(input.start)
  if (Number.isNaN(start.getTime())) return fail('Créneau invalide.')
  // Motif (11 déc. 2026) : obligatoire si le praticien en propose ; sa durée fixe celle du rendez-vous.
  const motif = motifOf(practitioner, input.motif)
  if ((practitioner.motifs ?? []).length && !motif) return fail('Choisissez le motif de consultation.')
  // « Pour » : le titulaire du compte (vide) ou l’un de ses proches.
  const forName = (input.forName ?? '').trim()
  const proche = forName ? espaceOf(member as { space?: unknown }).proches.find((x) => x.firstName === forName) : undefined
  if (forName && !proche) return fail('Proche introuvable.')
  // Données de santé d’un proche : son accord, ou celui de son représentant légal s’il est mineur (loi 18-07, art. 8).
  if (proche && !input.procheConsent) return fail(isMinor(proche.birthDate) ? 'Confirmez que vous êtes le parent ou le représentant légal de cet enfant.' : 'Confirmez que votre proche est d’accord.')
  const minutes = motif?.minutes ?? practitioner.slotMinutes ?? 30
  const p = await getPayload()
  const taken = await takenStarts(p, practitioner.id, new Date(start.getTime() - 864e5), new Date(start.getTime() + 864e5))
  if (!isBookable({ ...(practitioner as never as object), durationMinutes: minutes } as never, start.toISOString(), input.mode, taken)) return fail('Ce créneau vient d’être pris ou n’est plus disponible.', 409)

  let previous: Appointment | null = null
  if (input.replaces) {
    previous = await p.findByID({ collection: 'appointments', id: input.replaces, depth: 0, overrideAccess: true }).catch(() => null)
    if (!previous || Number(previous.patient) !== member.id || previous.status !== 'confirmed') return fail('Rendez-vous à déplacer introuvable.', 404)
  }
  const end = new Date(start.getTime() + minutes * 60000)
  let doc: Appointment
  try {
    doc = await p.create({
      collection: 'appointments',
      overrideAccess: true,
      data: {
        practitioner: practitioner.id,
        patient: member.id,
        start: start.toISOString(),
        end: end.toISOString(),
        mode: input.mode,
        status: 'confirmed',
        reason: (input.reason ?? '').trim().slice(0, 300) || undefined,
        motif: motif?.name,
        forName: forName || undefined,
        consentAt: new Date().toISOString(),
        procheConsentAt: proche ? new Date().toISOString() : undefined,
        slotKey: `${practitioner.id}:${start.toISOString()}`,
      },
    })
  } catch {
    return fail('Ce créneau vient d’être pris. Choisissez-en un autre.', 409)
  }
  if (input.mode === 'visio') {
    // Pas de confirmation sans salle : un échec du fournisseur annule la réservation (créneau libéré).
    const url = await createVideoRoom({ appointmentId: doc.id, start: doc.start, end: doc.end, demo: Boolean(practitioner.demo) }).catch(() => null)
    if (!url) {
      await p.delete({ collection: 'appointments', id: doc.id, overrideAccess: true }).catch(() => {})
      return fail('La salle de visio n’a pas pu être créée. Rendez-vous non enregistré : réessayez ou choisissez le cabinet.', 503)
    }
    doc = await p.update({ collection: 'appointments', id: doc.id, data: { videoUrl: url }, overrideAccess: true })
  }
  if (previous) await cancel(previous.id, 'patient', 'Rendez-vous déplacé', { silent: true, ignoreNotice: true })

  const rdv = rdvInfo(practitioner, doc, member)
  await bookingConfirmed({ to: member.email, firstName: member.firstName }, { ...rdv, ics: icsCalendar([appointmentEvent(practitioner, doc, false)]) }).catch(() => {})
  const owner = await ownerOf(practitioner)
  if (owner) await bookingToPractitioner({ to: owner.email }, { ...rdv, ics: icsCalendar([appointmentEvent(practitioner, doc, true, member)]) }).catch(() => {})
  return { id: doc.id }
}

const rdvInfo = (pr: Practitioner, a: Appointment, patient?: Member | null) => ({
  start: a.start,
  mode: a.mode,
  practitionerName: pr.name,
  address: pr.address,
  city: pr.city,
  fee: pr.fee,
  payment: pr.payment,
  paymentLink: pr.paymentLink,
  videoUrl: a.videoUrl,
  reason: a.reason,
  cancelNoticeHours: pr.cancelNoticeHours,
  patientName: patient ? `${patient.firstName} ${patient.lastName}` : undefined,
  demo: Boolean(pr.demo),
  consignes: consignesFor(pr, a.motif),
})

/** Événement d’agenda d’un rendez-vous, vu par le patient ou par le praticien. */
function appointmentEvent(pr: Practitioner, a: Appointment, forPractitioner: boolean, patient?: Member | null): CalEvent {
  const visio = a.mode === 'visio'
  const who = forPractitioner ? (patient ? `${patient.firstName} ${patient.lastName}` : 'Patient') : pr.name
  return {
    uid: `rdv-${a.id}`,
    start: a.start,
    end: a.end,
    summary: `${pr.demo ? '[Démonstration] ' : ''}Rendez-vous${visio ? ' en visio' : ''} — ${who}`,
    location: visio ? (a.videoUrl ?? 'Visio (lien dans DALIL)') : [pr.cabinetName, pr.address, pr.city].filter(Boolean).join(', '),
    description: [visio && a.videoUrl ? `Lien de la consultation : ${a.videoUrl}` : null, forPractitioner && a.reason ? `Motif : ${a.reason}` : null, forPractitioner ? `Agenda : ${SITE}/espace-pro` : `Gérer : ${SITE}/mon-compte`].filter(Boolean).join('\n'),
    url: visio && a.videoUrl ? a.videoUrl : `${SITE}${forPractitioner ? '/espace-pro' : '/mon-compte'}`,
    cancelled: a.status === 'cancelled',
  }
}

/** Fichier .ics d’un rendez-vous, pour son patient ou le praticien propriétaire de l’agenda. */
export async function appointmentIcs(id: number, member: Member): Promise<string | null> {
  const p = await getPayload()
  const a = await p.findByID({ collection: 'appointments', id, depth: 2, overrideAccess: true }).catch(() => null)
  if (!a) return null
  const pr = a.practitioner as Practitioner
  const patient = a.patient as Member
  const ownerId = typeof pr.owner === 'object' ? pr.owner?.id : pr.owner
  if (patient?.id === member.id) return icsCalendar([appointmentEvent(pr, a as Appointment, false)])
  if (ownerId === member.id) return icsCalendar([appointmentEvent(pr, a as Appointment, true, patient)])
  return null
}

/** Abonnement d’agenda d’un praticien (lien secret) : rendez-vous des 30 derniers jours et à venir. */
export async function practitionerFeed(id: number, token: string): Promise<string | null> {
  if (!validAgendaToken(await siteSecret(), id, token)) return null
  const p = await getPayload()
  const pr = await p.findByID({ collection: 'practitioners', id, depth: 0, overrideAccess: true }).catch(() => null)
  if (!pr) return null
  const { docs } = await p.find({ collection: 'appointments', where: { and: [{ practitioner: { equals: id } }, { start: { greater_than_equal: new Date(Date.now() - 30 * 864e5).toISOString() } }] }, depth: 1, limit: 1000, sort: 'start', overrideAccess: true })
  return icsCalendar(
    docs.map((a) => appointmentEvent(pr as Practitioner, a as Appointment, true, a.patient as Member)),
    `DALIL — ${pr.name}`,
  )
}

/** Liens « Connecter mon agenda » du praticien connecté. */
export const myAgendaLinks = async (pr: Practitioner) => agendaLinks(await siteSecret(), SITE, pr.id)

/**
 * Démonstration : les rendez-vous pris chez un praticien d’exemple sont effacés une fois l’heure passée
 * (tâche quotidienne). L’agenda d’exemple reste libre pour les visiteurs suivants.
 */
export async function purgeDemoAppointments() {
  const p = await getPayload()
  const { docs } = await p.find({ collection: 'practitioners', where: { demo: { equals: true } }, depth: 0, limit: 50, overrideAccess: true, select: { demo: true } })
  if (!docs.length) return { deleted: 0 }
  const res = await p.delete({ collection: 'appointments', overrideAccess: true, where: { and: [{ practitioner: { in: docs.map((d) => d.id) } }, { end: { less_than: new Date().toISOString() } }] } })
  return { deleted: res.docs?.length ?? 0 }
}

/**
 * Conservation (page Confidentialité) : un rendez-vous de santé est effacé 12 mois après sa date, annulé ou non.
 * Tâche du dimanche. Définitif : ni corbeille, ni version ; la sauvegarde le garde jusqu’à sa propre expiration.
 */
export async function purgeOldAppointments() {
  const p = await getPayload()
  const res = await p.delete({ collection: 'appointments', overrideAccess: true, where: { end: { less_than: retentionLimit(APPOINTMENT_RETENTION_MONTHS).toISOString() } } })
  return { deleted: res.docs?.length ?? 0 }
}

async function ownerOf(pr: Practitioner): Promise<Member | null> {
  if (!pr.owner) return null
  if (typeof pr.owner === 'object') return pr.owner as Member
  const p = await getPayload()
  return (await p.findByID({ collection: 'members', id: pr.owner, overrideAccess: true }).catch(() => null)) as Member | null
}

/** Annulation par le patient ou le praticien (contrôle des droits et du délai). */
export async function cancel(id: number, by: 'patient' | 'practitioner', reason?: string, opts: { silent?: boolean; ignoreNotice?: boolean } = {}): Promise<{ ok: true } | BookingError> {
  const p = await getPayload()
  const member = opts.ignoreNotice ? null : await currentMember()
  const a = await p.findByID({ collection: 'appointments', id, depth: 2, overrideAccess: true }).catch(() => null)
  if (!a || a.status !== 'confirmed') return fail('Rendez-vous introuvable.', 404)
  const pr = a.practitioner as Practitioner
  const patient = a.patient as Member
  if (!opts.ignoreNotice) {
    if (!member) return fail('Connectez-vous.', 401)
    const ownerId = typeof pr.owner === 'object' ? pr.owner?.id : pr.owner
    if (by === 'patient' && patient.id !== member.id) return fail('Accès refusé.', 403)
    if (by === 'practitioner' && ownerId !== member.id) return fail('Accès refusé.', 403)
    if (by === 'patient' && Date.parse(a.start) - Date.now() < (pr.cancelNoticeHours ?? 24) * 3600e3)
      return fail(`L’annulation en ligne n’est plus possible moins de ${pr.cancelNoticeHours ?? 24} h avant. Contactez le cabinet.`)
  }
  await p.update({ collection: 'appointments', id, overrideAccess: true, data: { status: 'cancelled', cancelledBy: by, cancelReason: reason?.slice(0, 200), slotKey: null } })
  // Liste d’attente (règle Doctolib) : un créneau libéré prévient les patients de ce praticien dont le rendez-vous est plus tard.
  if (Date.parse(a.start) > Date.now()) await alertWaitlist(pr, a.start, patient.id).catch(() => {})
  if (!opts.silent) {
    const rdv = rdvInfo(pr, a as Appointment, patient)
    if (by === 'practitioner') await bookingCancelled({ to: patient.email }, rdv, by, reason).catch(() => {})
    else {
      const owner = await ownerOf(pr)
      if (owner) await bookingCancelled({ to: owner.email }, rdv, by, reason).catch(() => {})
    }
  }
  return { ok: true }
}

/** Présence (règle Doctolib) : seul le praticien titulaire de l’agenda marque un rendez-vous passé « Non honoré » ou « Honoré ». Aucun email. */
export async function setAttendance(member: Member, id: number, status: Attendance): Promise<{ ok: true; status: Attendance } | BookingError> {
  const p = await getPayload()
  const a = await p.findByID({ collection: 'appointments', id, depth: 1, overrideAccess: true }).catch(() => null)
  if (!a) return fail('Rendez-vous introuvable.', 404)
  const pr = a.practitioner as Practitioner
  const ownerId = pr && typeof pr === 'object' ? (typeof pr.owner === 'object' ? pr.owner?.id : pr.owner) : null
  if (!ownerId || ownerId !== member.id) return fail('Accès refusé.', 403)
  if (!attendanceOpen(a)) return fail('Action impossible.', 409)
  if (a.status !== status) await p.update({ collection: 'appointments', id, overrideAccess: true, data: { status } })
  return { ok: true, status }
}

export type AppointmentView = { motif: string | null; forName: string | null; waitlist: boolean; canWaitlist: boolean; consignes: string[]; createdAt: string; cancelNoticeHours: number; practitionerId: number; specialtyLabel: string | null; demo: boolean; id: number; start: string; end: string; mode: Mode; status: string; reason: string | null; practitioner: { name: string; slug: string; address: string | null; city: string; fee: string | null; payment: string | null }; patient?: { name: string; phone: string; email: string }; videoUrl: string | null; canCancel: boolean }

const view = (a: Appointment, forPractitioner = false): AppointmentView => {
  const pr = a.practitioner as Practitioner
  const pa = a.patient as Member
  return {
    id: a.id,
    start: a.start,
    end: a.end,
    mode: a.mode,
    status: a.status,
    reason: a.reason ?? null,
    practitioner: { name: pr.name, slug: pr.slug ?? '', address: pr.address ?? null, city: pr.city, fee: pr.fee ?? null, payment: pr.payment ?? null },
    patient: forPractitioner ? { name: `${pa.firstName} ${pa.lastName}`, phone: pa.phone, email: pa.email } : undefined,
    videoUrl: a.videoUrl ?? null,
    canCancel: a.status === 'confirmed' && (forPractitioner || Date.parse(a.start) - Date.now() >= (pr.cancelNoticeHours ?? 24) * 3600e3),
    motif: a.motif ?? null,
    forName: a.forName ?? null,
    waitlist: Boolean(a.waitlist),
    // Règle Doctolib : la liste d’attente n’est proposée que pour un rendez-vous à 3 jours ou plus.
    canWaitlist: a.status === 'confirmed' && Date.parse(a.start) - Date.now() >= WAITLIST_MIN_DAYS * 864e5,
    consignes: consignesFor(pr, a.motif),
    createdAt: a.createdAt,
    cancelNoticeHours: pr.cancelNoticeHours ?? 24,
    practitionerId: pr.id,
    specialtyLabel: pr.specialties?.[0] ? specialtyLabel(pr.specialties[0]) : null,
    demo: Boolean(pr.demo),
  }
}

/** Rendez-vous du patient connecté. */
export async function myAppointments(member: Member) {
  const p = await getPayload()
  const { docs } = await p.find({ collection: 'appointments', where: { patient: { equals: member.id } }, depth: 2, limit: 200, sort: '-start', overrideAccess: true })
  return docs.map((a) => view(a))
}

/** Fiche praticien du compte pro connecté. */
export async function myPractitioner(member: Member) {
  const p = await getPayload()
  const { docs } = await p.find({ collection: 'practitioners', where: { owner: { equals: member.id } }, depth: 1, limit: 1, overrideAccess: true })
  return docs[0] ?? null
}

export async function practitionerAgenda(member: Member) {
  const pr = await myPractitioner(member)
  if (!pr) return []
  const p = await getPayload()
  const { docs } = await p.find({ collection: 'appointments', where: { and: [{ practitioner: { equals: pr.id } }, { start: { greater_than_equal: new Date(Date.now() - 7 * 864e5).toISOString() } }] }, depth: 2, limit: 500, sort: 'start', overrideAccess: true })
  return docs.map((a) => view(a, true))
}

/** Champs qu’un praticien peut modifier lui-même (publiés tout de suite, « déclaré par le praticien »). */
const PRO_FIELDS = ['title', 'bio', 'languages', 'cabinetName', 'address', 'city', 'wilaya', 'phone', 'modes', 'fee', 'payment', 'paymentLink', 'slotMinutes', 'minNoticeHours', 'horizonDays', 'cancelNoticeHours', 'weekly', 'closures', 'specialHours', 'motifs', 'consignes', 'acceptsPatientRequests'] as const
/** À la création seulement (ensuite, modifiables par l’équipe après vérification). */
const PRO_CREATE_FIELDS = ['name', 'specialties', 'diplomas'] as const

export async function saveMyPractitioner(member: Member, body: Record<string, unknown>): Promise<Practitioner | BookingError> {
  if (!member._verified) return fail('Confirmez d’abord votre adresse email.', 403)
  const p = await getPayload()
  // Un seul compte par personne : l’espace professionnel s’active sur le compte existant.
  if (member.kind !== 'pro') await p.update({ collection: 'members', id: member.id, data: { kind: 'pro' }, overrideAccess: true })
  const existing = await myPractitioner(member)
  const data: Record<string, unknown> = {}
  for (const k of PRO_FIELDS) if (k in body) data[k] = body[k]
  if (!existing) for (const k of PRO_CREATE_FIELDS) if (k in body) data[k] = body[k]
  // Diplômes : à la création, ou ajoutés ensuite (toujours « non vérifiés » ; ceux déjà vérifiés par l’équipe le restent).
  if (existing && Array.isArray(body.diplomas)) {
    const kept = (existing.diplomas ?? []) as { title: string; institution?: string | null; year?: number | null; verified?: boolean | null }[]
    const known = (d: Record<string, unknown>) => kept.find((k) => k.title === d.title && (k.institution ?? '') === (d.institution ?? ''))
    data.diplomas = (body.diplomas as Record<string, unknown>[]).filter((d) => d && d.title).map((d) => ({ title: d.title, institution: d.institution, year: d.year, verified: Boolean(known(d)?.verified) }))
  } else if (Array.isArray(data.diplomas)) data.diplomas = (data.diplomas as Record<string, unknown>[]).map((d) => ({ title: d.title, institution: d.institution, year: d.year, verified: false }))
  try {
    if (existing) return await p.update({ collection: 'practitioners', id: existing.id, data, overrideAccess: true })
    return await p.create({ collection: 'practitioners', data: { ...data, owner: member.id, status: 'pending' } as never, overrideAccess: true })
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Enregistrement impossible.')
  }
}

/**
 * Rappels de la veille (tâche planifiée quotidienne). Un rappel n’est marqué envoyé que si le fournisseur l’accepte ;
 * sinon il reste à envoyer et sera retenté à l’exécution suivante tant que le rendez-vous est à plus de 2 h.
 * Clé d’idempotence par rendez-vous : un nouvel essai n’envoie jamais deux fois le même rappel.
 */
export async function sendReminders() {
  const p = await getPayload()
  const from = new Date(Date.now() + 2 * 3600e3)
  const to = new Date(Date.now() + 36 * 3600e3)
  const { docs } = await p.find({ collection: 'appointments', where: { and: [{ status: { equals: 'confirmed' } }, { reminderSentAt: { exists: false } }, { start: { greater_than_equal: from.toISOString() } }, { start: { less_than: to.toISOString() } }] }, depth: 2, limit: 1000, overrideAccess: true })
  let sent = 0
  let failed = 0
  for (const a of docs) {
    const patient = a.patient as Member
    // Choix du membre (Paramètres › Notifications › Rappels de rendez-vous).
    if (!espaceOf(patient as { space?: unknown }).notifs.rdv) continue
    const ok = await bookingReminder({ to: patient.email, firstName: patient.firstName }, rdvInfo(a.practitioner as Practitioner, a as Appointment, patient), `rappel-rdv-${a.id}`).catch(() => false)
    if (!ok) {
      failed++
      continue
    }
    await p.update({ collection: 'appointments', id: a.id, data: { reminderSentAt: new Date().toISOString() }, overrideAccess: true })
    sent++
  }
  return { sent, failed }
}

/** Suppression du compte (RGPD / loi 18-07) : annule les rendez-vous à venir puis efface le compte. */
export async function deleteMyAccount(member: Member) {
  const p = await getPayload()
  const { docs } = await p.find({ collection: 'appointments', where: { and: [{ patient: { equals: member.id } }, { status: { equals: 'confirmed' } }, { start: { greater_than: new Date().toISOString() } }] }, depth: 0, limit: 500, overrideAccess: true })
  for (const a of docs) await cancel(a.id, 'patient', 'Compte supprimé', { ignoreNotice: true })
  await p.delete({ collection: 'appointments', where: { patient: { equals: member.id } }, overrideAccess: true })
  const pr = await myPractitioner(member)
  if (pr) await p.update({ collection: 'practitioners', id: pr.id, data: { status: 'suspended', owner: null }, overrideAccess: true })
  await p.delete({ collection: 'members', id: member.id, overrideAccess: true })
}

/** Export des données du compte (RGPD / loi 18-07) : rendez-vous pris et fiche praticien, sans notes internes. */
export async function exportSanteData(member: Member) {
  const p = await getPayload()
  const { docs } = await p.find({ collection: 'appointments', where: { patient: { equals: member.id } }, depth: 1, limit: 1000, sort: '-start', overrideAccess: true })
  const pr = await myPractitioner(member)
  const safe = pr ? (({ internalNote: _n, verifiedBy: _v, ...rest }) => rest)(pr as unknown as Record<string, unknown>) : null
  return {
    rendezVous: docs.map((a) => ({ praticien: (a.practitioner as Practitioner)?.name, debut: a.start, fin: a.end, mode: a.mode, statut: a.status, motif: a.reason ?? null, annulePar: a.cancelledBy ?? null, consentementLe: a.consentAt, creeLe: a.createdAt })),
    fichePraticien: safe,
  }
}

export type VideoAccess =
  | { state: 'open'; token: string; serverUrl: string; title: string; demo: boolean; closesAt: number }
  | { state: 'early'; title: string; opensAt: number }
  | { state: 'closed' | 'cancelled' | 'forbidden' | 'missing' | 'disabled' }

/** Entrée dans la salle de visio : patient ou praticien du rendez-vous seulement, et seulement autour de l’heure. */
export async function videoAccess(id: number, member: Member): Promise<VideoAccess> {
  if (!videoEnabled()) return { state: 'disabled' }
  const p = await getPayload()
  const a = await p.findByID({ collection: 'appointments', id, depth: 2, overrideAccess: true }).catch(() => null)
  if (!a || a.mode !== 'visio') return { state: 'missing' }
  const pr = a.practitioner as Practitioner
  const patient = a.patient as Member
  const ownerId = typeof pr.owner === 'object' ? pr.owner?.id : pr.owner
  const isPatient = patient?.id === member.id
  if (!isPatient && ownerId !== member.id) return { state: 'forbidden' }
  if (a.status !== 'confirmed') return { state: 'cancelled' }
  const { opensAt, closesAt } = videoWindow(a.start, a.end, Boolean(pr.demo))
  const title = isPatient ? `Consultation avec ${pr.name}` : `Consultation avec ${patient.firstName} ${patient.lastName}`
  if (Date.now() > closesAt) return { state: 'closed' }
  if (Date.now() < opensAt) return { state: 'early', title, opensAt }
  const t = await videoToken({ appointmentId: a.id, identity: `${isPatient ? 'patient' : 'praticien'}-${member.id}`, name: isPatient ? `${member.firstName} ${member.lastName}` : pr.name, closesAt })
  if (!t) return { state: 'disabled' }
  return { state: 'open', ...t, title, demo: Boolean(pr.demo), closesAt }
}


/* ——— Tableaux de bord (11 déc. 2026) : motifs, consignes, liste d’attente, demandes de patients ——— */

export const WAITLIST_MIN_DAYS = 3
type MotifRow = { name?: string | null; minutes?: number | null }
type ConsigneRow = { text?: string | null; motifs?: string[] | null }

export function motifOf(pr: Pick<Practitioner, 'motifs'>, name?: string | null): { name: string; minutes: number } | null {
  const m = ((pr.motifs ?? []) as MotifRow[]).find((x) => x.name && x.name === name)
  return m ? { name: String(m.name), minutes: Math.max(10, Math.min(240, Number(m.minutes) || 30)) } : null
}

/** Consignes qui s’appliquent au motif (une consigne sans motif vaut pour tous). */
export function consignesFor(pr: Pick<Practitioner, 'consignes'>, motif?: string | null): string[] {
  return ((pr.consignes ?? []) as ConsigneRow[]).filter((c) => c.text && (!c.motifs?.length || (motif ? c.motifs.includes(motif) : false))).map((c) => String(c.text))
}


/** Liste d’attente : le patient active ou retire l’alerte sur son rendez-vous (3 jours ou plus avant). */
export async function setWaitlist(member: Member, id: number, on: boolean): Promise<{ ok: true } | BookingError> {
  const p = await getPayload()
  const a = await p.findByID({ collection: 'appointments', id, depth: 0, overrideAccess: true }).catch(() => null)
  if (!a || Number(a.patient) !== member.id) return fail('Rendez-vous introuvable.', 404)
  if (on && (a.status !== 'confirmed' || Date.parse(a.start) - Date.now() < WAITLIST_MIN_DAYS * 864e5)) return fail('La liste d’attente s’ouvre seulement pour un rendez-vous à 3 jours ou plus.')
  await p.update({ collection: 'appointments', id, data: { waitlist: on }, overrideAccess: true })
  return { ok: true }
}

/** Un créneau s’est libéré : email aux patients en liste d’attente de ce praticien dont le rendez-vous est plus tard. */
async function alertWaitlist(pr: Practitioner, freedStart: string, exceptPatient: number) {
  const p = await getPayload()
  const { docs } = await p.find({ collection: 'appointments', where: { and: [{ practitioner: { equals: pr.id } }, { status: { equals: 'confirmed' } }, { waitlist: { equals: true } }, { start: { greater_than: freedStart } }] }, depth: 1, limit: 50, sort: 'start', overrideAccess: true })
  const seen = new Set<number>()
  for (const a of docs) {
    const patient = a.patient as Member
    if (!patient || typeof patient !== 'object' || patient.id === exceptPatient || seen.has(patient.id)) continue
    seen.add(patient.id)
    if (!espaceOf(patient as { space?: unknown }).notifs.wait) continue
    const ok = await waitlistSlotFreed({ to: patient.email, firstName: patient.firstName }, { practitionerName: pr.name, slug: pr.slug ?? '', demo: Boolean(pr.demo) }).catch(() => false)
    if (ok) await p.update({ collection: 'appointments', id: a.id, data: { waitlistNotifiedAt: new Date().toISOString() }, overrideAccess: true }).catch(() => {})
  }
}

/** Demandes de patients (règle Doctolib) : activées par le praticien, et seulement après un rendez-vous honoré. */
export async function canRequestPractitioner(memberId: number, practitionerId: number): Promise<boolean> {
  const p = await getPayload()
  const pr = await p.findByID({ collection: 'practitioners', id: practitionerId, depth: 0, overrideAccess: true }).catch(() => null)
  if (!pr || !pr.acceptsPatientRequests) return false
  const { totalDocs } = await p.count({ collection: 'appointments', where: { and: [{ practitioner: { equals: practitionerId } }, { patient: { equals: memberId } }, { status: { in: ['confirmed', 'completed'] } }, { end: { less_than: new Date().toISOString() } }] }, overrideAccess: true })
  return totalDocs > 0
}

/** Nombre de patients en liste d’attente (réglages rapides du praticien). */
export async function waitlistCount(practitionerId: number) {
  const p = await getPayload()
  const { totalDocs } = await p.count({ collection: 'appointments', where: { and: [{ practitioner: { equals: practitionerId } }, { status: { equals: 'confirmed' } }, { waitlist: { equals: true } }, { start: { greater_than: new Date().toISOString() } }] }, overrideAccess: true })
  return totalDocs
}
