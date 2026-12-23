import 'server-only'
import type { Member } from '@/payload-types'
import { espaceOf } from '@/modules/membres'
import { KIND_OF, kitEligible, type KitDoc, completion, getPricing, myTargets, photoQuota, planOf, readPricing, todosOf, PLAN_LABEL, type FicheCollection } from '@/modules/pros'
import type { ActItem, ProData, ProFiche } from '@/modules/pros/ui'
import { attendanceOf, myAgendaLinks, practitionerAgenda, specialtyLabel, waitlistCount, type AppointmentView } from '@/modules/sante'
import { ACTIVITIES, CATEGORIES, activityLabel, providerMissions, type MissionView } from '@/modules/services'
import { ficheThreads } from '@/modules/messages'
import { WILAYAS } from '@/platform/referentiel/catalog'
import { payload } from '@/platform/http'
import { adForbidden } from '@/platform/referentiel/conformite'
import type { Metadata } from 'next'
import { isLang, langPath, type Lang } from '@/platform/i18n'
import { dashText } from '@/platform/i18n/interface'
import { L, cap, fmtDate, makeT } from '@/platform/shell/dashboard/textCore'

/**
 * Espace professionnel (maquette ProEspace validée par Rad le 11 déc. 2026) : une fiche à la fois (sélecteur de fiche),
 * données réelles de Neon (agenda, missions, demandes, mesure d’audience, abonnements). Aucune donnée d’exemple.
 */
const ymd = (d: Date) => new Date(d.getTime() + 3600e3).toISOString().slice(0, 10)
const shortName = (full: string) => {
  const [a, b] = full.trim().split(/\s+/)
  return b ? `${a} ${b.charAt(0)}.` : (a ?? '')
}
const KIND_LABEL = { practitioners: L('Praticien de santé'), providers: L('Prestataire de services'), places: L('Établissement') } as const
const PATH = { practitioners: '/praticiens/', providers: '/prestataires/', places: '/adresses/' } as const
const fmt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
const delta = (a: number, b: number) => (b === 0 ? (a === 0 ? '' : '+100 %') : `${a >= b ? '+' : '−'}${Math.round((Math.abs(a - b) / b) * 100)} %`)

type Doc = Record<string, unknown> & { id: number }

export async function loadPro(member: Member, wanted?: string | null, lang: Lang = 'fr'): Promise<ProData | null> {
  const targets = await myTargets(member)
  if (!targets.length) return null
  // Langue de la page : libellés (Neon, puis copie du code) et dates (fuseau d’Alger).
  const text = await dashText(lang)
  const tr = makeT(text)
  const f = (iso: string, o: Intl.DateTimeFormatOptions) => fmtDate(lang, iso, o)
  const abbr = (iso: string) => (lang === 'ar' ? f(iso, { weekday: 'short' }) : f(iso, { weekday: 'short' }).replace('.', '').slice(0, 3).toUpperCase())
  const hour = (iso: string) => f(iso, { hour: '2-digit', minute: '2-digit' })
  const dayLong = (iso: string) => cap(f(iso, { weekday: 'long', day: 'numeric', month: 'long' }))
  const fiches: ProFiche[] = targets.map((t) => ({ key: `${t.collection}:${t.id}`, collection: t.collection, id: t.id, name: t.name, kindLabel: tr(KIND_LABEL[t.collection]), initial: t.name.replace(/^Dr\.?\s+/i, '').charAt(0).toUpperCase(), kind: KIND_OF[t.collection] }))
  const cur = fiches.find((x) => x.key === wanted) ?? fiches[0]
  const target = targets.find((t) => `${t.collection}:${t.id}` === cur.key)!
  const c = cur.collection as FicheCollection
  const p = await payload()
  const doc = (await p.findByID({ collection: c, id: cur.id, depth: 1, overrideAccess: true, ...(c === 'places' ? { draft: true } : {}) })) as unknown as Doc
  const [plan, quota, pricing] = await Promise.all([planOf(c, String(cur.id)), photoQuota(c, cur.id), readPricing()])
  const verified = kitEligible(c, target.doc as KitDoc)

  /* Activité */
  const threads = await ficheThreads(member.id, c === 'providers' ? [] : [{ collection: c, id: cur.id }]).catch(() => ({ asMember: [], asPro: [] }))
  const proThreads = threads.asPro.filter((t) => t.target.collection === c && t.target.id === cur.id)
  const memberNames = new Map<number, string>()
  for (const t of proThreads) {
    const m = (await p.findByID({ collection: 'members', id: t.memberId, depth: 0, overrideAccess: true }).catch(() => null)) as Member | null
    memberNames.set(t.memberId, m ? shortName(`${m.firstName} ${m.lastName}`) : '')
  }
  const threadItems = (tab: string, compose: string): ActItem[] =>
    proThreads.map((t) => ({
      id: `t-${t.memberId}`,
      tab,
      top: abbr(t.at),
      big: hour(t.at),
      title: memberNames.get(t.memberId) ?? '',
      sub: t.last,
      status: t.unread ? tr('Nouveau') : tr('Traité'),
      tone: t.unread ? 'blue' : 'grey',
      isNew: t.unread > 0,
      thread: { get: `/api/fiches/messages?c=${c}&id=${cur.id}&membre=${t.memberId}`, post: `/api/fiches/messages?c=${c}&id=${cur.id}&membre=${t.memberId}`, compose },
    }))
  let activity: ProData['activity']
  const since = new Date(Date.now() - 30 * 864e5).toISOString()
  const before = new Date(Date.now() - 60 * 864e5).toISOString()
  let req = [0, 0]
  let msgs = [0, 0]
  if (c === 'practitioners') {
    const agenda: AppointmentView[] = await practitionerAgenda(member).catch(() => [])
    const now = Date.now()
    const items: ActItem[] = agenda.map((a) => {
      const pastA = Date.parse(a.end) < now
      const isNew = a.status === 'confirmed' && !pastA && now - Date.parse(a.createdAt) < 2 * 864e5
      const who = a.patient ? shortName(a.patient.name) : ''
      const st = a.status === 'cancelled' ? ([tr('Annulé'), 'red'] as const) : a.status === 'no_show' ? ([tr('Non honoré'), 'grey'] as const) : pastA || a.status === 'completed' ? ([tr('Honoré'), 'grey'] as const) : isNew ? ([tr('Nouveau'), 'blue'] as const) : ([tr('Confirmé'), 'green'] as const)
      return {
        id: `a-${a.id}`,
        tab: a.status === 'cancelled' ? 'annule' : pastA ? 'passe' : 'avenir',
        top: abbr(a.start),
        big: hour(a.start),
        title: a.mode === 'visio' ? tr('Consultation en visio') : tr('Consultation au cabinet'),
        sub: [a.forName ? `${a.forName} (${who})` : who, dayLong(a.start), a.motif].filter(Boolean).join(', '),
        status: st[0],
        tone: st[1],
        tag: a.demo ? tr('Démo') : undefined,
        isNew,
        // Rendez-vous passé, non annulé : le praticien marque « Non honoré » ou revient à « Honoré » (règle Doctolib).
        ...(pastA && a.status !== 'cancelled' ? { choose: { url: `/api/rdv/${a.id}/presence`, value: attendanceOf(a.status), opts: [['no_show', tr('Non honoré')], ['completed', tr('Honoré')]] as [string, string][] } } : {}),
      }
    })
    const upcoming = items.filter((i) => i.tab === 'avenir')
    const wl = await waitlistCount(cur.id).catch(() => 0)
    const tabs: [string, string][] = [['avenir', tr('À venir')], ['passe', tr('Passés')], ['annule', tr('Annulés')]]
    if (doc.acceptsPatientRequests || proThreads.length) tabs.push(['demandes', tr('Demandes de patients')])
    activity = {
      title: tr('Prochains rendez-vous'),
      tabs,
      items: [...upcoming, ...items.filter((i) => i.tab !== 'avenir').reverse(), ...threadItems('demandes', tr('Répondre'))],
      side: [
        { label: tr('Horaires de consultation'), hint: tr('Ma fiche'), sec: 'horaires' },
        { label: tr('Absences et congés'), hint: tr('Ma fiche'), sec: 'abs' },
        { label: tr('Agenda'), hint: tr('Google Agenda, Apple Calendrier, Outlook'), sec: 'agenda' },
        { label: tr('Liste d’attente'), hint: tr(wl > 1 ? '{n} patients' : '{n} patient', { n: wl }), tab: 'avenir' },
      ],
      pending: items.filter((i) => i.isNew).length + proThreads.filter((t) => t.unread).length,
    }
    const created = (from: string, to?: string) => agenda.filter((a) => a.createdAt >= from && (!to || a.createdAt < to)).length
    req = [created(since), created(before, since)]
  } else if (c === 'providers') {
    const list: MissionView[] = await providerMissions(member).catch(() => [])
    const ST: Record<string, [string, ActItem['tone']]> = { requested: [tr('En attente'), 'wait'], accepted: [tr('Acceptée'), 'violet'], completed: [tr('Terminée'), 'green'], declined: [tr('Déclinée'), 'grey'], expired: [tr('Sans réponse'), 'grey'], cancelled: [tr('Annulée'), 'grey'] }
    const now = Date.now()
    const items: ActItem[] = list.map((m) => ({
      id: `m-${m.id}`,
      tab: m.status === 'requested' ? 'accepter' : m.status === 'accepted' && Date.parse(m.start) > now ? 'venir' : 'histo',
      top: abbr(m.start),
      big: f(m.start, { day: 'numeric' }),
      title: tr(m.activityLabel),
      sub: m.status === 'requested' ? tr('Client à {commune}, {date}', { commune: m.communeName ?? '', date: f(m.start, { weekday: 'long', day: 'numeric', month: 'long' }) }) : `${m.client.name}, ${f(m.start, { weekday: 'long', day: 'numeric', month: 'long' })}`,
      status: (ST[m.status] ?? ST.requested)[0],
      tone: (ST[m.status] ?? ST.requested)[1],
      tag: m.demo ? tr('Exemple') : undefined,
      isNew: m.status === 'requested',
      decide: m.canAccept ? `/api/services/missions/${m.id}` : undefined,
      href: `/missions/${m.id}`,
    }))
    activity = {
      title: tr('À accepter ou décliner'),
      tabs: [['accepter', tr('À accepter')], ['venir', tr('Missions à venir')], ['histo', tr('Historique')]],
      items,
      side: [
        { label: tr('Disponibilités'), hint: tr('Ma fiche'), sec: 'dispo' },
        { label: tr('Absences et congés'), hint: tr('Ma fiche'), sec: 'closures' },
        { label: tr('Zone'), hint: tr('Ma fiche'), sec: 'zone' },
      ],
      pending: items.filter((i) => i.isNew).length,
    }
    const created = (from: string, to?: string) => list.filter((m) => m.createdAt >= from && (!to || m.createdAt < to)).length
    req = [created(since), created(before, since)]
    const ids = list.map((m) => m.id)
    if (ids.length) {
      const count = async (from: string, to: string) => (await p.count({ collection: 'mission-messages', where: { and: [{ mission: { in: ids } }, { from: { equals: 'client' } }, { createdAt: { greater_than_equal: from } }, { createdAt: { less_than: to } }] }, overrideAccess: true })).totalDocs
      msgs = [await count(since, new Date().toISOString()), await count(before, since)]
    }
  } else {
    const leads = (await p.find({ collection: 'leads', where: { and: [{ targetCollection: { equals: 'places' } }, { targetId: { equals: String(cur.id) } }, { status: { not_equals: 'spam' } }] }, sort: '-createdAt', limit: 200, depth: 0, overrideAccess: true }).catch(() => ({ docs: [] }))).docs as unknown as { id: number; kind: string; name: string; message?: string; status: string; createdAt: string }[]
    const KIND: Record<string, string> = { devis: tr('Devis'), preinscription: tr('Préinscription'), rappel: tr('Être rappelé') }
    const today = ymd(new Date())
    const yest = ymd(new Date(Date.now() - 864e5))
    // États Nouveau / Transmis / Traité, réglés par le propriétaire de la fiche (/api/pro/demandes).
    const LS: Record<string, [string, ActItem['tone']]> = { nouveau: [tr('Nouveau'), 'blue'], transmis: [tr('Transmis'), 'wait'], traite: [tr('Traité'), 'grey'] }
    const items: ActItem[] = leads.map((l) => {
      const d = ymd(new Date(l.createdAt))
      const isNew = l.status === 'nouveau'
      const st = LS[l.status] ?? LS.nouveau
      return { id: `l-${l.id}`, tab: isNew ? 'nouveau' : 'traite', top: d === today ? tr('AUJ.') : d === yest ? tr('HIER') : abbr(l.createdAt), big: hour(l.createdAt), title: KIND[l.kind] ?? l.kind, sub: [l.name, l.message].filter(Boolean).join(' : '), status: st[0], tone: st[1], isNew, choose: { url: '/api/pro/demandes', id: l.id, value: LS[l.status] ? l.status : 'nouveau', opts: Object.entries(LS).map(([k, v]) => [k, v[0]]) } }
    })
    const tabs: [string, string][] = [['all', tr('Toutes')], ['nouveau', tr('Nouvelles')], ['traite', tr('Traitées')]]
    if (doc.messagingEnabled || proThreads.length) tabs.push(['messages', tr('Messages')])
    activity = {
      title: tr('Nouvelles demandes'),
      tabs,
      items: [...items, ...threadItems('messages', tr('Répondre'))],
      side: [
        { label: tr('Horaires'), hint: tr('Ma fiche'), sec: 'horaires' },
        { label: tr('Messagerie'), hint: tr('Ma fiche'), sec: 'msg' },
        { label: tr('Photos'), hint: tr('Ma fiche'), sec: 'photos' },
      ],
      pending: items.filter((i) => i.isNew).length + proThreads.filter((t) => t.unread).length,
    }
    req = [leads.filter((l) => l.createdAt >= since).length, leads.filter((l) => l.createdAt >= before && l.createdAt < since).length]
  }
  if (c !== 'providers') {
    const count = async (from: string, to: string) => (await p.count({ collection: 'fiche-messages' as never, where: { and: [{ targetCollection: { equals: c } }, { targetId: { equals: String(cur.id) } }, { from: { equals: 'member' } }, { createdAt: { greater_than_equal: from } }, { createdAt: { less_than: to } }] } as never, overrideAccess: true }).catch(() => ({ totalDocs: 0 }))).totalDocs
    msgs = [await count(since, new Date().toISOString()), await count(before, since)]
  }

  /* Mesure d’audience (metrics_daily) : 30 jours, comparés aux 30 précédents ; vues par photo. */
  const photos = ((doc.photos as unknown[]) ?? []).flatMap((m) => (m && typeof m === 'object' && (m as { url?: string }).url ? [m as { id: number; url: string; sizes?: { thumb?: { url?: string } } }] : []))
  const day0 = ymd(new Date(Date.now() - 29 * 864e5))
  const dayP = ymd(new Date(Date.now() - 59 * 864e5))
  const rows = (await p.find({ collection: 'metrics-daily', where: { and: [{ or: [{ and: [{ targetCollection: { equals: c } }, { targetId: { equals: String(cur.id) } }] }, ...(photos.length ? [{ and: [{ targetCollection: { equals: 'media' } }, { targetId: { in: photos.map((x) => String(x.id)) } }] }] : [])] }, { day: { greater_than_equal: dayP } }] }, limit: 2000, depth: 0, overrideAccess: true }).catch(() => ({ docs: [] }))).docs as unknown as { day: string; targetCollection: string; targetId: string; views?: number; directions?: number }[]
  const fiche = rows.filter((r) => r.targetCollection === c)
  const inRange = (r: { day: string }, a: string, b?: string) => String(r.day).slice(0, 10) >= a && (!b || String(r.day).slice(0, 10) < b)
  const sum = (list: typeof rows, k: 'views' | 'directions') => list.reduce((s, r) => s + (r[k] ?? 0), 0)
  const views = [sum(fiche.filter((r) => inRange(r, day0)), 'views'), sum(fiche.filter((r) => inRange(r, dayP, day0)), 'views')]
  const dirs = [sum(fiche.filter((r) => inRange(r, day0)), 'directions'), sum(fiche.filter((r) => inRange(r, dayP, day0)), 'directions')]
  const bars = Array.from({ length: 30 }, (_, i) => {
    const d = ymd(new Date(Date.now() - (29 - i) * 864e5))
    return sum(fiche.filter((r) => String(r.day).slice(0, 10) === d), 'views')
  })
  const REQ = c === 'practitioners' ? tr('Rendez-vous') : tr('Demandes')
  const k = (label: string, v: [number, number] | number[], color: string, override?: string) => {
    const d = override ?? delta(v[0], v[1])
    return { label, value: fmt(v[0]), delta: d, color, dFg: d.startsWith('+') ? '#0b6b3c' : d.startsWith('−') ? '#b42318' : 'var(--muted)' }
  }
  const total = req[0] + msgs[0] + dirs[0]
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0)

  /* Abonnement */
  const subs = (await p.find({ collection: 'subscriptions', where: { and: [{ targetCollection: { equals: c } }, { targetId: { equals: String(cur.id) } }] }, sort: '-createdAt', limit: 20, depth: 0, overrideAccess: true }).catch(() => ({ docs: [] }))).docs as unknown as { plan: string; status: string; startsAt?: string; endsAt?: string }[]
  const label = (plan: string) => (PLAN_LABEL[plan as keyof typeof PLAN_LABEL] ?? plan).replace(' — ', ' ')
  const dates = (s: { startsAt?: string; endsAt?: string }, long = false) => (s.startsAt && s.endsAt ? tr('Du {debut} au {fin}', { debut: f(s.startsAt, { day: 'numeric', month: long ? 'long' : 'short', year: 'numeric' }), fin: f(s.endsAt, { day: 'numeric', month: long ? 'long' : 'short', year: 'numeric' }) }) : '')
  const running = subs.find((s) => s.status === 'active' && s.endsAt && Date.parse(s.endsAt) > Date.now())
  const STAT: Record<string, [string, ActItem['tone']]> = { active: [tr('Active'), 'green'], expiree: [tr('Expirée'), 'grey'], en_attente: [tr('En attente'), 'wait'], annulee: [tr('Annulée'), 'grey'] }
  const pr = pricing as { annualFreeMonths?: number | null; plans?: { code?: string; label?: string | null; monthlyDZD?: number | null; features?: string[] | null }[] | null }
  const free = Math.max(0, Math.min(11, Number(pr?.annualFreeMonths ?? 2)))
  const money = (v: number) => tr('{n} DA', { n: fmt(v) })
  const planCard = (code: 'pro' | 'premium', fallback: string[]) => {
    const pl = pr?.plans?.find((x) => x.code === code)
    const m = pl?.monthlyDZD
    return { code, name: pl?.label || (code === 'pro' ? 'Pro' : 'Premium'), month: m ? tr('{prix} / mois', { prix: money(m) }) : tr('Tarif sur demande'), year: m ? tr('{prix} / an', { prix: money(m * (12 - free)) }) : tr('Tarif sur demande'), feats: (pl?.features?.length ? pl.features : fallback).map((x) => tr(x)) }
  }
  const gratuitMax = (await getPricing().then((x) => (x as { photoQuota?: { gratuit?: number | null } } | null)?.photoQuota?.gratuit).catch(() => null)) ?? 1

  const meta =
    c === 'practitioners'
      ? [((doc.specialties as string[]) ?? [])[0] ? specialtyLabel(((doc.specialties as string[]) ?? [])[0]) : '', doc.city].filter(Boolean).join(', ')
      : c === 'providers'
        ? [((doc.offers as { activity?: string }[]) ?? []).map((o) => (o.activity ? tr(activityLabel(o.activity)) : '')).filter(Boolean).slice(0, 2).join(', '), WILAYAS.find((w) => String(w.code) === String(doc.wilaya))?.name].filter(Boolean).join(', ')
        : [doc.category, doc.city].filter(Boolean).join(', ')
  const agendaLinked = false
  const todos = todosOf(cur.kind, doc, { agenda: agendaLinked })
  const look = espaceOf(member as { space?: unknown }).prefs.look
  return {
    text,
    me: { initial: (member.firstName || member.email).charAt(0).toUpperCase(), photo: member.photo && typeof member.photo === 'object' ? (member.photo.sizes?.thumb?.url ?? member.photo.url ?? null) : null, look, unread: activity.pending },
    fiches,
    fiche: { ...cur, slug: target.slug, path: `${PATH[c]}${target.slug}`, meta, plan, verified, tag: doc.demo ? (c === 'practitioners' ? tr('Démo') : tr('Exemple')) : undefined, draft: c === 'places' && doc._status !== 'published', noAds: adForbidden(c, doc.category) },
    doc: { ...doc, photos: undefined, owner: undefined, internalNote: undefined, source: undefined, contributor: undefined, specialtyLabels: ((doc.specialties as string[]) ?? []).map((x) => specialtyLabel(x)) },
    todos,
    pct: completion(todos),
    activity,
    kpis: [k(tr('Vues'), views, '#2F6BFF'), k(REQ, req, '#0F9D58'), k(tr('Messages'), msgs, '#38d181'), k(tr('Itinéraires'), dirs, '#EA580C', c === 'providers' ? tr('Sans adresse') : undefined)],
    bars,
    axis: [f(new Date(Date.now() - 29 * 864e5).toISOString(), { day: 'numeric', month: 'short' }), f(new Date(Date.now() - 14 * 864e5).toISOString(), { day: 'numeric', month: 'short' }), f(new Date().toISOString(), { day: 'numeric', month: 'short' })],
    split: [{ label: REQ, pct: pct(req[0]) }, { label: tr('Messages'), pct: pct(msgs[0]) }, { label: tr('Itinéraires'), pct: pct(dirs[0]) }],
    photos: photos.map((ph) => ({ id: ph.id, url: ph.sizes?.thumb?.url ?? ph.url, views: sum(rows.filter((r) => r.targetCollection === 'media' && r.targetId === String(ph.id) && inRange(r, day0)), 'views') })),
    quota,
    sub:
      plan === 'gratuit' || !running
        ? { plan: plan === 'gratuit' ? tr('Gratuit') : cap(plan), status: tr('Sans abonnement'), dates: tr('Votre fiche est publiée gratuitement.'), cta: tr('Choisir ma formule') }
        : { plan: label(running.plan), status: tr('Active'), dates: dates(running, true), cta: tr('Changer ou renouveler') },
    history: subs.map((s) => ({ plan: label(s.plan), dates: dates(s), status: (STAT[s.status] ?? STAT.en_attente)[0], tone: (STAT[s.status] ?? STAT.en_attente)[1] })),
    plans: [
      { code: 'gratuit', name: tr('Gratuit'), month: tr('{n} DA', { n: 0 }), year: tr('{n} DA', { n: 0 }), feats: [tr('Fiche publiée sur DALIL'), tr(gratuitMax > 1 ? '{n} photos' : '{n} photo', { n: gratuitMax }), tr('Demandes de contact'), tr('Statistiques de la fiche')] },
      planCard('pro', adForbidden(c, doc.category) ? [L('Tout le gratuit')] : [L('Tout le gratuit'), L('Mention « Partenaire »')]),
      planCard('premium', [L('Tout le Pro'), L('Assistant Premium')]),
    ],
    free,
    agenda: c === 'practitioners' ? await myAgendaLinks(doc as never) : null,
    wilayas: WILAYAS.map(({ code, name }) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    activities: ACTIVITIES.map((a) => ({ value: a.value, label: tr(a.label) })),
    activityGroups: CATEGORIES.map((g) => ({ label: tr(g.label), items: g.activities.map(([v, l]) => [v, tr(l)] as [string, string]) })),
    sensitive: ACTIVITIES.filter((a) => a.sensitive).map((a) => a.value),
    messagesHref: `/espace-pro/activite?fiche=${cur.key}`,
  }
}

/** Langue de la page (/x, /en/x, /ar/x). */
export const proLang = async (params: Promise<{ lang: string }>): Promise<Lang> => {
  const { lang } = await params
  return isLang(lang) ? lang : 'fr'
}
/** Titre de l’onglet dans la langue de la page ; pages de compte jamais indexées. */
export async function proMeta(params: Promise<{ lang: string }>, title: string): Promise<Metadata> {
  return { title: makeT(await dashText(await proLang(params)))(title), robots: { index: false } }
}
/** Lien interne dans la langue de la page (redirections). */
export const inLang = (lang: Lang, href: string) => langPath(lang, href)
