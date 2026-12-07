import 'server-only'
import { isOwnerRole } from '@/platform/access'
import type { ActionDef } from '@/platform/actions/types'
import { payload as getPayload } from '@/platform/http'
import { SITE, TEAM, send } from '@/platform/mail'
import { renderCampaign } from './Campaigns'
import { SECTORS, WILAYAS } from '@/platform/referentiel/catalog'
import { staffReq, requireRole, OpsError } from '@/platform/ops/context'
import { composeDigest, telegramSummary, type DigestPlace } from './digest'
import { coverOf } from '@/modules/annuaire'
import { directionsUrl as directionsLink } from '@/platform/maps'

type Campaign = { id: number; subject: string; title: string; body: string; ctaLabel?: string | null; ctaUrl?: string | null; sentAt?: string | null; recipients?: number | null }

const wilayaCode = (v?: string) => {
  if (!v) return undefined
  const t = v.trim().toLowerCase()
  const w = WILAYAS.find((x) => String(x.code) === String(Number(t)) || x.name.toLowerCase() === t)
  if (!w) throw new OpsError(`Wilaya inconnue : ${v}.`)
  return w
}

/** Brouillon Telegram (canal) : publication décidée par Saïd seul, par la garde existante de la collection. */
async function channelPost(ctx: Parameters<ActionDef['run']>[1], data: { title: string; text: string; buttons?: { label: string; url: string }[] }, publish: boolean) {
  const p = await getPayload()
  const req = await staffReq(p, ctx)
  const post = (await p.create({ collection: 'telegram-posts', req, overrideAccess: false, data: { title: data.title.slice(0, 120), text: data.text.slice(0, 4096), buttons: data.buttons, status: 'draft' } as never })) as unknown as { id: number }
  const patron = ctx.principal.kind === 'staff' && isOwnerRole(ctx.principal.role)
  if (publish && patron) {
    // Décision de Saïd : « Programmée » sans date = envoi immédiat après la réponse (channelOnDecision).
    await p.update({ collection: 'telegram-posts', id: post.id, req, overrideAccess: false, data: { status: 'scheduled' } as never })
    return { id: post.id, etat: 'publication en cours' }
  }
  return { id: post.id, etat: 'brouillon — en attente de la décision d’un patron (propriétaire)' }
}

export const actions: ActionDef[] = [
  {
    name: 'preparer_newsletter',
    title: 'Préparer une newsletter',
    description:
      'Compose un brouillon de newsletter au gabarit DALIL : une carte par fiche (photo de la fiche, nom, catégorie et ville, une phrase, liens « Voir la fiche » et « Itinéraire »). Ciblage par sujet (texte : « pédiatre », « boulangerie »…), wilaya, rubrique ; fiches classées par le score DALIL (les mieux notées d’abord), avec photo en priorité. Mise en page et délivrabilité gérées par DALIL (domaine authentifié, désinscription). Rien n’est envoyé. Textes repris des fiches, jamais inventés.',
    module: 'communication',
    access: 'staff',
    readOnly: false,
    input: {
      type: 'object',
      properties: {
        texte: { type: 'string', maxLength: 80, description: 'Sujet cherché dans le nom ou la catégorie des fiches (ex. « pédiatre »).' },
        wilaya: { type: 'string', description: 'Nom ou code de la wilaya.' },
        rubrique: { type: 'string', enum: SECTORS.map((s) => s.slug) },
        jours: { type: 'number', description: 'Seulement les fiches publiées ou mises à jour depuis N jours (par défaut : 30 sans texte, aucune limite avec un texte).' },
        limite: { type: 'number', default: 6, description: 'Nombre de fiches (cartes), 1 à 12.' },
        objet: { type: 'string', description: 'Objet de l’email (sinon objet proposé).' },
        titre: { type: 'string', description: 'Titre affiché en tête de l’email.' },
        introduction: { type: 'string', maxLength: 600, description: 'Paragraphe d’ouverture (sinon phrase neutre).' },
      },
    },
    run: async (input: { texte?: string; wilaya?: string; rubrique?: string; jours?: number; limite?: number; objet?: string; titre?: string; introduction?: string }, ctx) => {
      requireRole(ctx, 'staff')
      const w = wilayaCode(input.wilaya)
      const sector = input.rubrique ? SECTORS.find((s) => s.slug === input.rubrique) : undefined
      if (input.rubrique && !sector) throw new OpsError(`Rubrique inconnue : ${input.rubrique}.`)
      const text = input.texte?.trim()
      const days = input.jours ?? (text ? null : 30)
      const p = await getPayload()
      const and: Record<string, unknown>[] = [{ _status: { equals: 'published' } }]
      if (days) and.push({ updatedAt: { greater_than: new Date(Date.now() - Math.min(Math.max(days, 1), 365) * 86_400_000).toISOString() } })
      if (w) and.push({ wilaya: { equals: String(w.code) } })
      if (sector) and.push({ sector: { equals: sector.slug } })
      if (text) and.push({ or: [{ name: { like: text } }, { category: { like: text } }] })
      const limit = Math.min(Math.max(input.limite ?? 6, 1), 12)
      const { docs } = await p.find({ collection: 'places', where: { and } as never, sort: '-score', limit: limit * 3, depth: 1, overrideAccess: true, select: { name: true, city: true, category: true, intro: true, slug: true, address: true, place: true, photos: true, externalPhotos: true } as never })
      type Row = DigestPlace & { address?: string | null; place?: string | null; photos?: unknown[]; externalPhotos?: unknown[] }
      const rows = docs as unknown as Row[]
      // Une vraie photo du lieu d’abord (le classement DALIL est gardé dans chaque groupe).
      const real = (r: Row) => Boolean(r.photos?.length || r.externalPhotos?.length)
      const places: DigestPlace[] = [...rows.filter(real), ...rows.filter((r) => !real(r))].slice(0, limit).map((r) => {
        const src = coverOf(r as never)
        return { ...r, image: src ? (src.startsWith('/') ? `${SITE}${src}` : src) : null, itineraire: directionsLink({ titre: r.name, adresse: r.address ?? r.place, ville: r.city }) }
      })
      if (!places.length) throw new OpsError(text ? `Aucune fiche publiée pour « ${text} »${w ? ` à ${w.name}` : ''}.` : 'Aucune adresse publiée sur cette période : pas de newsletter à préparer.')
      const draft = composeDigest(places, { wilaya: w?.name, rubrique: sector?.title, site: SITE, subject: input.objet, titre: input.titre, intro: input.introduction })
      const req = await staffReq(p, ctx)
      const doc = (await p.create({ collection: 'campaigns', req, overrideAccess: false, data: draft })) as unknown as Campaign
      return { id: doc.id, objet: draft.subject, titre: draft.title, fiches: places.map((x) => x.name), photos: places.filter((x) => x.image).length, suite: 'Relire dans /admin › Envois newsletter, s’envoyer un test (tester_newsletter), puis programmer_campagne (date, cible) ou envoyer_newsletter (tout de suite, administrateur).' }
    },
  },
  {
    name: 'tester_newsletter',
    title: 'Envoyer un test de newsletter',
    description:
      'Envoie une newsletter (brouillon ou non) en TEST à une seule adresse : celle d’un compte de l’équipe DALIL (par défaut, celle de la personne qui demande) ou salam@mydalil.com. Objet préfixé [TEST]. Aucun abonné ne la reçoit. Refuse toute autre adresse (anti-abus).',
    module: 'communication',
    access: 'staff',
    readOnly: false,
    input: { type: 'object', required: ['id'], properties: { id: { type: 'number' }, adresse: { type: 'string', description: 'Email d’un compte de l’équipe ou salam@mydalil.com (facultatif).' } } },
    run: async (input: { id: number; adresse?: string }, ctx) => {
      requireRole(ctx, 'staff')
      if (ctx.principal.kind !== 'staff') throw new OpsError('Réservé à l’équipe.')
      const p = await getPayload()
      const c = (await p.findByID({ collection: 'campaigns', id: input.id, depth: 0, overrideAccess: true })) as unknown as Campaign
      const me = (await p.findByID({ collection: 'users', id: ctx.principal.userId, depth: 0, overrideAccess: true })) as unknown as { email?: string }
      const wanted = (input.adresse ?? me.email ?? TEAM).trim().toLowerCase()
      let allowed = wanted === TEAM.toLowerCase() || wanted === me.email?.toLowerCase()
      if (!allowed) {
        const { totalDocs } = await p.find({ collection: 'users', where: { email: { equals: wanted } }, limit: 1, depth: 0, overrideAccess: true })
        allowed = totalDocs > 0
      }
      if (!allowed) throw new OpsError(`Test refusé : ${wanted} n’est pas l’adresse d’un compte de l’équipe DALIL. Ajoutez-la à un compte /admin ou utilisez ${TEAM}.`)
      const ok = await send(wanted, `[TEST] ${c.subject}`, renderCampaign(c, 'Ceci est un envoi de test.'))
      return { envoye: ok, a: wanted, objet: `[TEST] ${c.subject}`, abonnes_touches: 0 }
    },
  },
  {
    name: 'envoyer_newsletter',
    title: 'Envoyer une newsletter',
    description:
      'Envoie une newsletter en brouillon aux abonnés confirmés (envoi unique et définitif, logique existante), puis prépare le même résumé pour le canal Telegram (publié si Saïd le demande, sinon brouillon pour Saïd). Exige confirmer: true.',
    module: 'communication',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', required: ['id', 'confirmer'], properties: { id: { type: 'number' }, confirmer: { type: 'boolean', description: 'true pour envoyer réellement (irréversible).' }, canal: { type: 'boolean', default: true, description: 'Préparer aussi le résumé Telegram.' } } },
    run: async (input: { id: number; confirmer?: boolean; canal?: boolean }, ctx) => {
      requireRole(ctx, 'admin')
      const p = await getPayload()
      const c = (await p.findByID({ collection: 'campaigns', id: input.id, depth: 0, overrideAccess: true })) as unknown as Campaign
      if (c.sentAt) throw new OpsError(`Newsletter déjà envoyée le ${c.sentAt} : un envoi part une seule fois.`)
      if (input.confirmer !== true) return { simulation: true, objet: c.subject, message: 'Ajoutez confirmer: true pour envoyer. Envoi définitif.' }
      const req = await staffReq(p, ctx)
      // Logique existante : le hook `dispatch` de la collection envoie aux abonnés confirmés et pose sentAt (garde d’envoi unique).
      const after = (await p.update({ collection: 'campaigns', id: c.id, req, overrideAccess: false, data: { sendNow: true } as never })) as unknown as Campaign
      const sent = (await p.findByID({ collection: 'campaigns', id: c.id, depth: 0, overrideAccess: true })) as unknown as Campaign
      const canal = input.canal === false ? null : await channelPost(ctx, telegramSummary(sent ?? after, SITE), true)
      return { envoyee: Boolean(sent.sentAt), destinataires: sent.recipients ?? 0, canal }
    },
  },
  {
    name: 'publier_canal',
    title: 'Publier sur le canal Telegram',
    description:
      'Prépare un message du canal Telegram DALIL (titre + texte, liens facultatifs) ou, avec id, demande la publication d’un brouillon existant. Seul Saïd (patron) publie : pour un autre administrateur, le message reste en brouillon pour Saïd.',
    module: 'communication',
    access: 'admin',
    readOnly: false,
    input: {
      type: 'object',
      properties: {
        id: { type: 'number', description: 'Brouillon existant à publier.' },
        titre: { type: 'string' },
        texte: { type: 'string' },
        liens: { type: 'array', maxItems: 3, items: { type: 'object', required: ['label', 'url'], properties: { label: { type: 'string' }, url: { type: 'string' } } } },
      },
    },
    run: async (input: { id?: number; titre?: string; texte?: string; liens?: { label: string; url: string }[] }, ctx) => {
      requireRole(ctx, 'admin')
      if (input.id != null) {
        const patron = ctx.principal.kind === 'staff' && isOwnerRole(ctx.principal.role)
        if (!patron) return { id: input.id, etat: 'brouillon — seul un patron (propriétaire) publie sur le canal' }
        const p = await getPayload()
        await p.update({ collection: 'telegram-posts', id: input.id, req: await staffReq(p, ctx), overrideAccess: false, data: { status: 'scheduled' } as never })
        return { id: input.id, etat: 'publication en cours' }
      }
      if (!input.texte?.trim()) throw new OpsError('Texte du message manquant.')
      return channelPost(ctx, { title: input.titre?.trim() || input.texte.trim().slice(0, 60), text: input.texte.trim(), buttons: input.liens?.slice(0, 3) }, true)
    },
  },
]
