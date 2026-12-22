import 'server-only'
import type { Member } from '@/payload-types'
import { espaceOf, readSession } from '@/modules/membres'
import type { Base, EspaceItem, Fav, HomeData, MsgRow, Place } from '@/modules/membres/ui'
import { canRequestPractitioner, myAppointments, type AppointmentView } from '@/modules/sante'
import { missionInbox, myMissions, type MissionView } from '@/modules/services'
import { myClassifieds } from '@/modules/annonces'
import { ficheThreads } from '@/modules/messages'
import { cardsBySlugs, searchPlaces } from '@/modules/annuaire'
import { WILAYAS } from '@/platform/referentiel/catalog'
import { rubricOf } from '@/platform/shell/nav'
import type { RubricKey } from '@/platform/shell/dashboard/icons'
import { payload } from '@/platform/http'
import type { Metadata } from 'next'
import { isLang, langPath, type Lang } from '@/platform/i18n'
import { dashText } from '@/platform/i18n/interface'
import { L, cap, fmtDate, makeT, type TFn } from '@/platform/shell/dashboard/textCore'

/**
 * Tableau de bord particulier (maquettes validées par Rad le 11 déc. 2026) : la page assemble les données des métiers
 * (santé, services, annonces, messages, annuaire) au format de l’interface. Aucune donnée d’exemple.
 */
/** Dates et heures dans la langue de la page (fuseau d’Alger) : jamais d’état partagé entre deux requêtes. */
const dates = (lang: Lang) => {
  const f = (iso: string, o: Intl.DateTimeFormatOptions) => fmtDate(lang, iso, o)
  const hour = (iso: string) => f(iso, { hour: '2-digit', minute: '2-digit' })
  const chip = (iso: string) => f(iso, { day: 'numeric', month: 'short' })
  return {
    f,
    hour,
    chip,
    dayAbbr: (iso: string) => (lang === 'ar' ? f(iso, { weekday: 'short' }) : f(iso, { weekday: 'short' }).replace('.', '').slice(0, 3).toUpperCase()),
    num: (iso: string) => f(iso, { day: 'numeric' }),
    shortDate: (iso: string) => `${cap(f(iso, { weekday: 'short' }))} ${f(iso, { day: 'numeric', month: 'short', year: 'numeric' })}`,
    shortDay: (iso: string) => `${f(iso, { weekday: 'short' })} ${f(iso, { day: 'numeric', month: 'short' })}`,
    longDate: (iso: string) => cap(f(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })),
  }
}
const ymd = (iso: string) => new Date(new Date(iso).getTime() + 3600e3).toISOString().slice(0, 10)
/** Langue de la page : libellés (Neon, puis copie du code) et dates. */
type X = { t: TFn; lang: Lang; d: ReturnType<typeof dates> }
const when = (iso: string, { t, d }: X) => {
  const day = ymd(iso)
  const today = ymd(new Date().toISOString())
  const yesterday = ymd(new Date(Date.now() - 864e5).toISOString())
  return day === today ? d.hour(iso) : day === yesterday ? t('Hier') : d.chip(iso)
}

/* ——— Rendez-vous ——— */
const past = (a: AppointmentView) => Date.parse(a.end) < Date.now()
/** Statut réel du rendez-vous (« Non honoré » marqué par le praticien, sinon « Honoré » une fois passé). */
function rdvStatus(a: AppointmentView, t: TFn): { status: string; tone: EspaceItem['tone']; steps: number; group: string } {
  if (a.status === 'cancelled') return { status: t('Annulé'), tone: 'grey', steps: 0, group: 'annule' }
  if (a.status === 'no_show') return { status: t('Non honoré'), tone: 'grey', steps: 0, group: 'passe' }
  if (a.status === 'completed' || past(a)) return { status: t('Honoré'), tone: 'green', steps: 3, group: 'passe' }
  return { status: t('Confirmé'), tone: 'blue', steps: 2, group: 'avenir' }
}
const drName = (a: AppointmentView) => (a.practitioner.name + (a.specialtyLabel ? `, ${a.specialtyLabel.toLowerCase()}` : ''))
const where = (a: AppointmentView, t: TFn) => (a.mode === 'visio' ? t('en visio') : t('au cabinet'))

async function rdvItems(member: Member, list: AppointmentView[], threads: Awaited<ReturnType<typeof ficheThreads>>, { t, d }: X): Promise<EspaceItem[]> {
  const { dayAbbr, hour, longDate, num, shortDate, shortDay } = d
  const allowed = new Map<number, boolean>()
  for (const id of new Set(list.map((a) => a.practitionerId))) allowed.set(id, await canRequestPractitioner(member.id, id).catch(() => false))
  return list.map((a) => {
    const s = rdvStatus(a, t)
    const minutes = Math.round((Date.parse(a.end) - Date.parse(a.start)) / 60000)
    const upcoming = s.group === 'avenir'
    const facts = [
      { label: t('Date'), value: longDate(a.start) },
      { label: t('Heure'), value: hour(a.start) },
      ...(upcoming ? [{ label: t('Pour'), value: a.forName || t('Moi') }] : []),
      ...(upcoming && a.motif ? [{ label: t('Motif'), value: t('{motif}, {n} min', { motif: a.motif, n: minutes }) }] : []),
      { label: t('Consultation'), value: a.mode === 'visio' ? t('En visio') : [t('Au cabinet'), a.practitioner.city].filter(Boolean).join(', ') },
      ...(upcoming ? [a.mode === 'visio' ? { label: t('Lien de la visio'), value: t('Envoyé avant la consultation') } : { label: t('Annulation'), value: t('Jusqu’à {n} h avant', { n: a.cancelNoticeHours }) }] : []),
    ]
    const hasThread = threads.asMember.some((t) => t.target.collection === 'practitioners' && t.target.id === a.practitionerId)
    const canWrite = Boolean(allowed.get(a.practitionerId))
    const addr = [a.practitioner.address, a.practitioner.city].filter(Boolean).join(', ')
    return {
      id: `rdv-${a.id}`,
      group: s.group,
      title: drName(a),
      sub: `${shortDate(a.start)}, ${hour(a.start)}, ${where(a, t)}`,
      status: s.status,
      tone: s.tone,
      tag: a.demo ? t('Démo') : undefined,
      day: dayAbbr(a.start),
      num: num(a.start),
      steps: s.steps,
      facts,
      brief: upcoming && a.consignes.length ? a.consignes : undefined,
      waitlist: upcoming && a.canWaitlist ? { url: `/api/rdv/${a.id}/attente`, on: a.waitlist } : null,
      thread:
        upcoming || hasThread || canWrite
          ? { sys: [t('Rendez-vous confirmé, {date}', { date: shortDay(a.createdAt) })], ...(hasThread || canWrite ? { get: `/api/fiches/messages?c=practitioners&id=${a.practitionerId}` } : {}), ...(canWrite ? { post: `/api/fiches/messages?c=practitioners&id=${a.practitionerId}`, key: 'body' as const, compose: t('Envoyer une demande') } : {}) }
          : null,
      actions: upcoming
        ? [
            ...(a.mode === 'cabinet' && addr ? [{ label: t('Itinéraire'), kind: 'p' as const, href: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr)}` }] : []),
            ...(a.canCancel ? [{ label: t('Annuler le rendez-vous'), kind: 'd' as const, post: { url: `/api/rdv/${a.id}/annuler`, body: { by: 'patient' }, confirm: t('Annuler le rendez-vous ?') } }] : []),
          ]
        : [{ label: t('Reprendre rendez-vous'), kind: 'p' as const, href: `/praticiens/${a.practitioner.slug}` }],
      date: a.start,
    }
  })
}

/* ——— Demandes (missions) ——— */
const MISSION: Record<string, { status: string; tone: EspaceItem['tone']; steps: number; group: string }> = {
  requested: { status: L('En attente'), tone: 'wait', steps: 1, group: 'cours' },
  accepted: { status: L('Acceptée'), tone: 'violet', steps: 2, group: 'cours' },
  declined: { status: L('Déclinée'), tone: 'grey', steps: 0, group: 'fini' },
  expired: { status: L('Sans réponse'), tone: 'grey', steps: 0, group: 'fini' },
  cancelled: { status: L('Annulée'), tone: 'grey', steps: 0, group: 'fini' },
  completed: { status: L('Terminée'), tone: 'green', steps: 3, group: 'fini' },
}
function demItems(list: MissionView[], { t, d }: X): EspaceItem[] {
  const { shortDay } = d
  return list.map((m) => {
    const s = MISSION[m.status] ?? MISSION.requested
    const sub = m.status === 'accepted' ? t('{nom}, intervention le {date}', { nom: m.provider.name, date: shortDay(m.start) }) : m.status === 'completed' ? t('{nom}, terminée le {date}', { nom: m.provider.name, date: shortDay(m.completedAt ?? m.end) }) : t('{nom}, envoyée le {date}', { nom: m.provider.name, date: shortDay(m.createdAt) })
    const sys = [t('Demande envoyée, {date}', { date: shortDay(m.createdAt) })]
    if (m.respondedAt && (m.status === 'accepted' || m.status === 'completed')) sys.push(t('Demande acceptée, {date}', { date: shortDay(m.respondedAt) }))
    if (m.status === 'completed') sys.push(t('Mission terminée, {date}', { date: shortDay(m.completedAt ?? m.end) }))
    const open = m.status === 'requested' || m.status === 'accepted' || m.status === 'completed'
    return {
      id: `dem-${m.id}`,
      group: s.group,
      title: t(m.activityLabel),
      sub,
      status: t(s.status),
      tone: s.tone,
      tag: m.demo ? t('Exemple') : undefined,
      steps: s.steps,
      facts: [
        { label: t('Prestataire'), value: m.provider.name },
        { label: t('Wilaya'), value: m.providerWilaya ?? m.communeName ?? '' },
        { label: t('Langues'), value: m.providerLanguages.join(', ') },
        { label: t('Prix'), value: m.estimate ?? t('À convenir') },
      ].filter((x) => x.value),
      thread: { sys, get: `/api/services/missions/${m.id}/messages`, ...(open && m.messaging ? { post: `/api/services/missions/${m.id}/messages`, key: 'body' as const, compose: t('Écrire au prestataire') } : {}) },
      actions: [
        ...(m.canReview ? [{ label: t('Laisser un avis'), kind: 'p' as const, href: `/missions/${m.id}` }] : []),
        ...(m.canCancel ? [{ label: t('Annuler la demande'), kind: 'd' as const, post: { url: `/api/services/missions/${m.id}`, body: { action: 'cancel' }, confirm: t('Annuler la demande ?') } }] : []),
        ...(s.group === 'fini' ? [{ label: t('Refaire une demande'), kind: 'g' as const, href: `/prestataires/${m.provider.slug}` }] : []),
      ],
      date: m.start,
    }
  })
}

/* ——— Annonces ——— */
const ANN: Record<string, { status: string; tone: EspaceItem['tone']; steps: number; group: string }> = {
  pending: { status: L('En vérification'), tone: 'wait', steps: 1, group: 'verif' },
  published: { status: L('Publiée'), tone: 'pink', steps: 3, group: 'ligne' },
  rejected: { status: L('Refusée'), tone: 'red', steps: 0, group: 'archive' },
  expired: { status: L('Expirée'), tone: 'grey', steps: 0, group: 'archive' },
  closed: { status: L('Retirée'), tone: 'grey', steps: 0, group: 'archive' },
}
type Classif = Awaited<ReturnType<typeof myClassifieds>>
function annItems(c: Classif, { t, d }: X): EspaceItem[] {
  const { f } = d
  return c.mine.map((a) => {
    const s = ANN[a.status] ?? ANN.pending
    const conv = c.conversations.find((x) => x.role === 'seller' && x.classified.id === a.id)
    const live = a.status === 'published' || a.status === 'pending'
    return {
      id: `ann-${a.id}`,
      group: s.group,
      title: a.title,
      sub: a.price,
      status: t(s.status),
      tone: s.tone,
      tag: a.example ? t('Exemple') : undefined,
      steps: s.steps,
      facts: [
        { label: t('Prix'), value: a.price },
        { label: t('Catégorie'), value: [a.categoryLabel, a.subLabel].filter(Boolean).join(', ') },
        ...(a.status === 'published' && a.publishedAt ? [{ label: t('Publiée le'), value: f(a.publishedAt, { day: 'numeric', month: 'long', year: 'numeric' }) }] : []),
        ...(a.status === 'published' ? [{ label: t('Messages'), value: String(a.conversations) }] : []),
        ...(a.rejectionReason ? [{ label: t('Refusée'), value: a.rejectionReason }] : []),
      ],
      thread: conv ? { sys: [], get: `/api/annonces/${a.id}/messages?contact=${conv.buyerId}`, post: `/api/annonces/${a.id}/messages?contact=${conv.buyerId}`, key: 'text' as const, compose: t('Répondre à l’acheteur') } : null,
      actions: live
        ? [
            { label: t('Modifier'), kind: 'p' as const, href: `/annonces/deposer?modifier=${a.id}` },
            ...(a.status === 'published' ? [{ label: t('Voir l’annonce'), kind: 'g' as const, href: a.href }] : []),
            { label: t('Retirer l’annonce'), kind: 'd' as const, post: { url: `/api/annonces/${a.id}`, body: { action: 'close' }, confirm: t('Retirer l’annonce ?') } },
          ]
        : [{ label: t('Déposer une annonce'), kind: 'p' as const, href: '/annonces/deposer' }],
      date: a.publishedAt ?? new Date().toISOString(),
    }
  })
}

/* ——— Ensemble ——— */
async function ficheNames(ids: { collection: string; id: number }[]) {
  const p = await payload()
  const out = new Map<string, { name: string; slug: string }>()
  for (const t of ids) {
    const d = (await p.findByID({ collection: t.collection as 'places', id: t.id, depth: 0, overrideAccess: true }).catch(() => null)) as { name?: string; slug?: string } | null
    if (d) out.set(`${t.collection}:${t.id}`, { name: String(d.name ?? ''), slug: String(d.slug ?? '') })
  }
  return out
}

export async function loadEspace(member: Member, pageLang: Lang = 'fr') {
  const text = await dashText(pageLang)
  const x: X = { t: makeT(text), lang: pageLang, d: dates(pageLang) }
  const session = await readSession()
  const espace = espaceOf(member as { space?: unknown })
  const [appointments, missions, classifieds, threads] = await Promise.all([
    myAppointments(member).catch(() => [] as AppointmentView[]),
    myMissions(member).catch(() => [] as MissionView[]),
    myClassifieds(member).catch(() => ({ mine: [], conversations: [] }) as unknown as Classif),
    ficheThreads(member.id).catch(() => ({ asMember: [], asPro: [] })),
  ])
  const inbox = await missionInbox(missions.map((m) => m.id), 'client').catch(() => ({}) as Awaited<ReturnType<typeof missionInbox>>)
  const names = await ficheNames(threads.asMember.map((t) => t.target))
  const msgs: MsgRow[] = [
    ...missions.flatMap((m) => {
      const i = inbox[m.id]
      return i ? [{ who: m.provider.name, text: i.last, at: i.at, unread: i.unread > 0, rubric: 'services' as RubricKey, href: `/mon-compte/demandes?id=dem-${m.id}` }] : []
    }),
    ...classifieds.conversations.map((c) => ({ who: c.classified.title, text: c.last, at: c.at, unread: c.unread > 0, rubric: 'annonces' as RubricKey, href: c.role === 'seller' ? `/mon-compte/annonces?id=ann-${c.classified.id}` : `${c.classified.href}#contact` })),
    ...threads.asMember.map((t) => {
      const n = names.get(`${t.target.collection}:${t.target.id}`)
      const rdv = appointments.find((a) => a.practitionerId === t.target.id)
      return { who: n?.name ?? '', text: t.last, at: t.at, unread: t.unread > 0, rubric: (t.target.collection === 'practitioners' ? 'sante' : 'decouvrir') as RubricKey, href: t.target.collection === 'practitioners' ? `/mon-compte/rendez-vous${rdv ? `?id=rdv-${rdv.id}` : ''}` : `/adresses/${n?.slug ?? ''}` }
    }),
  ].sort((a, b) => b.at.localeCompare(a.at))
  const badges = {
    rdv: threads.asMember.filter((t) => t.target.collection === 'practitioners').reduce((s, t) => s + t.unread, 0),
    dem: Object.values(inbox).reduce((s, i) => s + i.unread, 0),
    ann: classifieds.conversations.filter((c) => c.role === 'seller').reduce((s, c) => s + c.unread, 0),
  }
  const unread = badges.rdv + badges.dem + classifieds.conversations.reduce((s, c) => s + c.unread, 0) + threads.asMember.filter((t) => t.target.collection !== 'practitioners').reduce((s, t) => s + t.unread, 0)
  const code = Number(session?.profile.wilaya) || null
  const photo = member.photo && typeof member.photo === 'object' ? (member.photo.sizes?.thumb?.url ?? member.photo.url ?? null) : null
  const base: Base = {
    firstName: member.firstName,
    lastName: member.lastName,
    initial: (member.firstName || member.email).charAt(0).toUpperCase(),
    photo,
    email: member.email,
    phone: member.phone,
    verified: Boolean(member._verified),
    pro: member.kind === 'pro',
    wilaya: { code, name: WILAYAS.find((w) => w.code === code)?.name ?? '' },
    wilayas: WILAYAS.map(({ code, name }) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    interest: session?.profile.interest ?? '',
    espace,
    badges,
    unread,
    messagesHref: (msgs.find((m) => m.unread) ?? msgs[0])?.href ?? '/mon-compte/demandes',
    text,
  }
  const rdv = await rdvItems(member, appointments, threads, x)
  return { base, rdv, dem: demItems(missions, x), ann: annItems(classifieds, x), msgs, session, x }
}

export async function loadHome(e: Awaited<ReturnType<typeof loadEspace>>): Promise<HomeData> {
  const { t } = e.x
  const { chip, hour } = e.x.d
  const now = new Date().toISOString()
  const upcoming = e.rdv.filter((r) => r.group === 'avenir').sort((a, b) => a.date.localeCompare(b.date))
  const next = upcoming[0]
  const latest = <T extends { date: string }>(list: T[]) => [...list].sort((a, b) => b.date.localeCompare(a.date))[0]
  const r = upcoming[0] ?? latest(e.rdv)
  const d = e.dem.find((x) => x.group === 'cours') ?? latest(e.dem)
  const a = e.ann.find((x) => x.group !== 'archive') ?? e.ann[0]
  const card = (rubric: RubricKey, href: string, it: (typeof e.rdv)[number] | undefined, empty: string) =>
    it ? { rubric, href: `${href}?id=${it.id}`, date: chip(it.date), title: it.title, sub: it.sub, status: it.status, tone: it.tone, tag: it.tag, steps: it.steps } : { rubric, href: empty === 'Prendre rendez-vous' ? '/praticiens' : empty === 'Trouver un prestataire' ? '/services' : '/annonces/deposer', empty: t(empty) }
  let near: Place[] = []
  if (e.base.wilaya.code) {
    const { places } = await searchPlaces({ wilaya: String(e.base.wilaya.code) }, 4).catch(() => ({ places: [] }))
    near = places.slice(0, 4).map((p) => placeRow(p))
  }
  return {
    next: next ? { day: next.day ?? '', num: next.num ?? '', text: `${hour(next.date)}, ${next.title.split(',')[0]}`, href: `/mon-compte/rendez-vous?id=${next.id}` } : null,
    cards: [card('sante', '/mon-compte/rendez-vous', r, L('Prendre rendez-vous')), card('services', '/mon-compte/demandes', d, L('Trouver un prestataire')), card('annonces', '/mon-compte/annonces', a, L('Déposer une annonce'))],
    events: [...e.rdv.filter((x) => x.group !== 'annule').map((x) => ({ date: ymd(x.date), kind: 'c' as const })), ...e.dem.filter((x) => x.status === t('Acceptée') || x.status === t('Terminée')).map((x) => ({ date: ymd(x.date), kind: 'i' as const }))],
    messages: e.msgs.slice(0, 3).map((m) => ({ ...m, at: when(m.at, e.x) })),
    near,
    today: now,
  }
}

export const placeRow = (p: { name: string; category: string; city: string; sector: string; slug: string }): Place => ({
  name: p.name,
  meta: [p.category, p.city].filter(Boolean).join(', '),
  rubric: (rubricOf(`/annuaire/${p.sector}`) ?? 'vivre') as RubricKey,
  href: `/adresses/${p.slug}`,
})

/** Favoris (espace du membre) rangés par rubrique, avec la catégorie et la ville des adresses. */
export async function loadFavs(session: Awaited<ReturnType<typeof readSession>>, t: TFn = makeT(null)) {
  const favs = session?.state.favorites ?? []
  const listings = favs.filter((x) => x.itemType === 'listing').map((x) => x.itemKey)
  const cards = listings.length ? await cardsBySlugs(listings).catch(() => []) : []
  const out: Fav[] = favs.map((x) => {
    const c = cards.find((k) => k.slug === x.itemKey)
    const rubric: RubricKey = x.itemType === 'practitioner' ? 'sante' : x.itemType === 'provider' ? 'services' : c ? ((rubricOf(`/annuaire/${c.sector}`) ?? 'vivre') as RubricKey) : ((rubricOf(x.path) ?? 'vivre') as RubricKey)
    const second = c?.pos ? { label: t('Itinéraire'), href: `https://www.google.com/maps/dir/?api=1&destination=${c.pos[0]},${c.pos[1]}` } : x.itemType === 'provider' ? { label: t('Envoyer une demande'), href: `${x.path}#demande` } : undefined
    return { id: x.id, key: `${x.itemType}:${x.itemKey}`, type: x.itemType, name: x.label, meta: c ? [c.category, c.city].filter(Boolean).join(', ') : '', rubric, href: x.path, second }
  })
  const lists = (session?.state.collections ?? []).map((l) => ({ id: l.id, name: l.name, favs: (session?.state.items ?? []).filter((i) => i.collectionId === l.id && favs.some((x) => x.id === i.favoriteId)).map((i) => i.favoriteId) }))
  return { favs: out.reverse(), lists }
}

/** Langue de la page (/x, /en/x, /ar/x). */
export const pageLang = async (params: Promise<{ lang: string }>): Promise<Lang> => {
  const { lang } = await params
  return isLang(lang) ? lang : 'fr'
}
/** Titre de l’onglet dans la langue de la page ; pages de compte jamais indexées. */
export async function dashMeta(params: Promise<{ lang: string }>, title: string): Promise<Metadata> {
  return { title: makeT(await dashText(await pageLang(params)))(title), robots: { index: false } }
}
/** Lien interne dans la langue de la page (redirections). */
export const inLang = (lang: Lang, href: string) => langPath(lang, href)
