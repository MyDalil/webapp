import 'server-only'
import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import type { ActionContext, ActionDef } from '@/platform/actions/types'
import { ActionError, S, absoluteUrl, wilayaCode } from '@/platform/actions'
import { payloadFor } from '@/platform/actions/payload'
import { confirmRef, confirmUrl } from '@/platform/telegram/callback'
import { layout, paragraphs, send } from '@/platform/mail'
import { CHAMPS_FR, FIELD_MAP, LABEL, describeChange, extractValues, inferFields, normalizeFor, proposeReply, type Change, type ChampFr, type PlaceField } from './signalementRules'

/**
 * Actions des signalements (4 déc. 2026) — mêmes fonctions pour Telegram, WhatsApp, les IA (MCP) et /admin.
 * Recherche CIBLÉE : la fiche est trouvée par la valeur signalée (une requête filtrée, 6 lignes au plus), jamais
 * par relecture de l’annuaire. Seuls les champs demandés changent, en brouillon ; un humain publie.
 */
type Db = { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }
const exec = async (p: Payload, q: unknown) => (p.db as unknown as Db).drizzle.execute(q)
const MAX_MATCH = 6

type PlaceRow = { id: number; name: string; slug?: string | null; wilaya?: string | null } & Partial<Record<PlaceField, string | null>>

/** Fiches dont une coordonnée correspond à une valeur signalée (9 derniers chiffres, hôte du site, email). */
export async function findByValues(p: Payload, v: { phones: string[]; hosts: string[]; emails: string[] }): Promise<number[]> {
  const ids = new Set<number>()
  for (const n of v.phones) {
    const { rows } = await exec(p, sql`SELECT id FROM places WHERE deleted_at IS NULL AND (right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 9) = ${n} OR right(regexp_replace(coalesce(whatsapp, ''), '\D', '', 'g'), 9) = ${n}) LIMIT ${MAX_MATCH}`)
    rows.forEach((r) => ids.add(Number(r.id)))
  }
  for (const h of v.hosts) {
    const like = `%${h}%`
    const { rows } = await exec(p, sql`SELECT id FROM places WHERE deleted_at IS NULL AND (lower(coalesce(website, '')) LIKE ${like} OR lower(coalesce(facebook, '')) LIKE ${like} OR lower(coalesce(instagram, '')) LIKE ${like}) LIMIT ${MAX_MATCH}`)
    rows.forEach((r) => ids.add(Number(r.id)))
  }
  for (const e of v.emails) {
    const { rows } = await exec(p, sql`SELECT id FROM places WHERE deleted_at IS NULL AND lower(coalesce(email, '')) = ${e} LIMIT ${MAX_MATCH}`)
    rows.forEach((r) => ids.add(Number(r.id)))
  }
  return [...ids].slice(0, MAX_MATCH)
}

async function findByName(p: Payload, name: string, wilaya: string | null): Promise<number[]> {
  const where = { and: [{ name: { like: name } }, ...(wilaya ? [{ wilaya: { equals: wilaya } }] : [])] }
  const r = await p.find({ collection: 'places', where: where as never, limit: MAX_MATCH, depth: 0, overrideAccess: true, select: { name: true } as never })
  return (r.docs as unknown as { id: number }[]).map((d) => Number(d.id))
}

const refId = (v: unknown): number | null => {
  const m = /^(?:places-)?(\d+)$/.exec(String(v ?? '').trim())
  return m ? Number(m[1]) : null
}
const placeUrl = (row: PlaceRow) => (row.slug ? absoluteUrl(`/adresses/${row.slug}`) : absoluteUrl(`/admin/collections/places/${row.id}`))
const staffId = (ctx: ActionContext) => (ctx.principal.kind === 'staff' ? ctx.principal.userId : undefined)

type TraiterInput = { texte: string; fiche?: string; valeurErronee?: string; nomFiche?: string; wilaya?: string; champs?: ChampFr[]; nouvelleValeur?: string; emailSignaleur?: string }

const traiterSignalement: ActionDef<TraiterInput> = {
  name: 'traiter_signalement',
  title: 'Traiter un signalement d’erreur',
  description:
    'Équipe : à utiliser quand un message (souvent transféré tel quel) signale une erreur sur une fiche de l’annuaire — numéro, site, email, adresse ou nom qui n’appartient pas au lieu. Trouve la fiche directement par la valeur fautive, change UNIQUEMENT les champs demandés (par défaut : supprime la valeur fautive), en brouillon, enregistre le signalement et propose la réponse au signaleur. Publication ensuite par un humain (bouton ou lien signé).',
  module: 'annuaire',
  access: 'staff',
  readOnly: false,
  input: {
    type: 'object',
    properties: {
      texte: S.texte('Le signalement complet, tel que reçu.', 6000),
      fiche: S.texte('Facultatif : fiche ciblée, « places-12 » ou « 12 », si plusieurs fiches correspondent.', 20),
      valeurErronee: S.texte('Valeur fausse affichée (numéro, site, email…), si elle est connue.', 300),
      nomFiche: S.texte('Nom de la fiche concernée (ex. « Mairie de Batna »).', 160),
      wilaya: S.wilaya,
      champs: { type: 'array', maxItems: 8, items: { type: 'string', enum: CHAMPS_FR }, description: 'Champs à corriger. Absent : les champs qui contiennent la valeur fautive.' },
      nouvelleValeur: S.texte('Nouvelle valeur. Absente : la valeur fautive est supprimée.', 300),
      emailSignaleur: S.texte('Email de la personne qui signale (pour la réponse).', 200),
    },
    required: ['texte'],
  },
  async run(input, ctx) {
    const { payload: p, opts } = await payloadFor(ctx)
    const fromValue = input.valeurErronee ? extractValues(input.valeurErronee) : { phones: [], hosts: [], emails: [] }
    const fromText = extractValues(input.texte)
    const values = { phones: [...new Set([...fromValue.phones, ...fromText.phones])], hosts: [...new Set([...fromValue.hosts, ...fromText.hosts])], emails: [...new Set([...fromValue.emails, ...fromText.emails])] }

    let ids: number[] = []
    const forced = refId(input.fiche)
    if (input.fiche && !forced) throw new ActionError('invalid_input', 'Fiche attendue au format places-12 ou 12.')
    if (forced) ids = [forced]
    else {
      ids = await findByValues(p, values)
      if (!ids.length && input.nomFiche) ids = await findByName(p, input.nomFiche, input.wilaya ? wilayaCode(input.wilaya) : null)
    }
    if (!ids.length) return { summary: 'Aucune fiche trouvée pour ce signalement. Donnez la valeur fausse exacte, ou le nom de la fiche et sa wilaya.', trouvees: 0 }

    const rows = (await Promise.all(ids.map((id) => p.findByID({ collection: 'places', id, depth: 0, overrideAccess: true }).catch(() => null)))).filter(Boolean) as unknown as PlaceRow[]
    if (!rows.length) return { summary: 'Fiche introuvable.', trouvees: 0 }
    // Plusieurs fiches portent la valeur (ex. le vrai propriétaire du numéro) : le nom donné départage, sinon on demande.
    const words = (input.nomFiche ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\W+/).filter((w) => w.length > 2)
    const byName = words.length ? rows.filter((r) => words.every((w) => r.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(w))) : []
    if (byName.length === 1) rows.splice(0, rows.length, byName[0])
    if (rows.length > 1)
      return {
        summary: `${rows.length} fiches correspondent. Précisez laquelle corriger (champ « fiche », ex. places-${rows[0].id}).`,
        trouvees: rows.length,
        fiches: rows.map((r) => ({ fiche: `places-${r.id}`, nom: r.name, url: placeUrl(r) })),
      }
    const place = rows[0]

    const asked = (input.champs ?? []).map((c) => FIELD_MAP[c]).filter(Boolean)
    const fields = asked.length ? asked : inferFields(place as unknown as Record<string, unknown>, values)
    if (!fields.length) return { summary: `Fiche trouvée : ${place.name} (places-${place.id}). Aucun champ ne contient la valeur signalée : précisez les champs à corriger.`, trouvees: 1, fiche: `places-${place.id}`, url: placeUrl(place) }

    const nouvelle = input.nouvelleValeur?.trim() || null
    const changes: Change[] = fields
      .map((f) => ({ champ: f, ancienneValeur: place[f] ? String(place[f]) : null, nouvelleValeur: nouvelle }))
      .filter((c) => normalizeFor(c.champ, c.ancienneValeur) !== normalizeFor(c.champ, c.nouvelleValeur))
    if (!changes.length) return { summary: `Fiche déjà à jour : ${place.name} (places-${place.id}).`, trouvees: 1, fiche: `places-${place.id}` }

    const data = Object.fromEntries(changes.map((c) => [c.champ, c.nouvelleValeur]))
    // Brouillon de la fiche : le public garde la version publiée jusqu’au clic « Publier » d’un humain.
    await p.update({ collection: 'places', id: place.id, draft: true, data: data as never, ...opts })

    const reply = proposeReply(place.name, changes)
    const signaleur = input.emailSignaleur?.trim().toLowerCase() || fromText.emails.find((e) => !changes.some((c) => c.champ === 'email' && normalizeFor('email', c.ancienneValeur) === e)) || null
    const resume = `${place.name} — ${changes.map((c) => LABEL[c.champ].toLowerCase()).join(', ')}`
    const sig = (await p.create({
      collection: 'signalements' as never,
      overrideAccess: true,
      depth: 0,
      context: opts.context,
      data: { place: place.id, statut: 'brouillon', resume, champs: changes, texte: input.texte, emailSignaleur: signaleur ?? undefined, reponse: reply, canal: ctx.channel, traitePar: staffId(ctx) } as never,
    })) as unknown as { id: number }

    const before = Object.fromEntries(changes.map((c) => [LABEL[c.champ], c.ancienneValeur]))
    const after = Object.fromEntries(changes.map((c) => [LABEL[c.champ], c.nouvelleValeur ?? 'supprimé']))
    return {
      summary: `Correction préparée en brouillon : ${place.name} (places-${place.id}), signalement n° ${sig.id}.\n${changes.map(describeChange).join('\n')}${signaleur ? `\nRéponse à : ${signaleur}` : '\nAdresse du signaleur inconnue : donnez-la avant l’envoi de la réponse.'}`,
      collection: 'places',
      id: place.id,
      signalement: sig.id,
      before,
      after,
      emailSignaleur: signaleur,
      reponseProposee: reply,
      lienPublier: confirmUrl('p', `places-${place.id}`),
      url: placeUrl(place),
    }
  },
}

const modifierSignalement: ActionDef<{ id: number; emailSignaleur?: string; reponse?: string }> = {
  name: 'modifier_signalement',
  title: 'Compléter un signalement',
  description: 'Équipe : ajoute ou corrige l’email du signaleur, ou modifie la réponse proposée, avant l’envoi.',
  module: 'annuaire',
  access: 'staff',
  readOnly: false,
  input: { type: 'object', properties: { id: { type: 'integer', minimum: 1, description: 'Numéro du signalement.' }, emailSignaleur: S.texte('Email du signaleur.', 200), reponse: S.texte('Nouveau texte de la réponse.', 6000) }, required: ['id'] },
  async run(input, ctx) {
    const { payload: p, opts } = await payloadFor(ctx)
    const data: Record<string, unknown> = {}
    if (input.emailSignaleur) {
      const e = input.emailSignaleur.trim().toLowerCase()
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new ActionError('invalid_input', 'Email invalide.')
      data.emailSignaleur = e
    }
    if (input.reponse?.trim()) data.reponse = input.reponse.trim()
    if (!Object.keys(data).length) throw new ActionError('invalid_input', 'Rien à changer : email ou réponse attendu.')
    const cur = (await p.findByID({ collection: 'signalements' as never, id: input.id, depth: 0, overrideAccess: true }).catch(() => null)) as { reponseEnvoyeeAt?: string | null; statut?: string } | null
    if (!cur) throw new ActionError('not_found', `Signalement n° ${input.id} introuvable.`)
    if (cur.reponseEnvoyeeAt) throw new ActionError('invalid_input', 'Réponse déjà envoyée : le signalement est clos.')
    await p.update({ collection: 'signalements' as never, id: input.id, data: data as never, depth: 0, ...opts })
    const ref = confirmRef('envoyer_reponse_signalement', { id: input.id })
    const ready = cur.statut === 'publie' && (data.emailSignaleur || (cur as { emailSignaleur?: string }).emailSignaleur)
    return { summary: `Signalement n° ${input.id} complété (${Object.keys(data).join(', ')}).${ready ? ' Réponse prête à l’envoi.' : ''}`, signalement: input.id, lienEnvoyer: ready && ref ? confirmUrl('x', ref) : null }
  },
}

const envoyerReponse: ActionDef<{ id: number }> = {
  name: 'envoyer_reponse_signalement',
  title: 'Envoyer la réponse au signaleur',
  description: 'Administrateur (patron ou admin) : envoie la réponse proposée d’un signalement depuis salam@mydalil.com, une seule fois, après publication de la correction. À distance : bouton ou lien signé, jamais par une IA seule.',
  module: 'annuaire',
  access: 'admin',
  readOnly: false,
  input: { type: 'object', properties: { id: { type: 'integer', minimum: 1 } }, required: ['id'] },
  async run(input, ctx) {
    const { payload: p, opts } = await payloadFor(ctx)
    const s = (await p.findByID({ collection: 'signalements' as never, id: input.id, depth: 0, overrideAccess: true }).catch(() => null)) as { statut?: string; emailSignaleur?: string | null; reponse?: string | null; reponseEnvoyeeAt?: string | null; resume?: string | null } | null
    if (!s) throw new ActionError('not_found', `Signalement n° ${input.id} introuvable.`)
    if (s.reponseEnvoyeeAt) return { summary: `Réponse déjà envoyée le ${s.reponseEnvoyeeAt.slice(0, 10)} : rien n’est renvoyé.`, signalement: input.id }
    if (s.statut === 'brouillon') throw new ActionError('invalid_input', 'Publiez d’abord la correction : la réponse annonce une fiche à jour.')
    if (!s.emailSignaleur) throw new ActionError('invalid_input', `Adresse du signaleur manquante : complétez le signalement n° ${input.id} (modifier_signalement).`)
    if (!s.reponse?.trim()) throw new ActionError('invalid_input', 'Réponse vide.')
    const ok = await send(s.emailSignaleur, 'Rectification effectuée — MyDalil', layout('Rectification effectuée', paragraphs(s.reponse)), { idempotencyKey: `signalement-${input.id}` })
    if (!ok) throw new ActionError('failed', 'Envoi refusé par le fournisseur d’emails. Réessayez plus tard ou répondez à la main.')
    await p.update({ collection: 'signalements' as never, id: input.id, data: { statut: 'repondu', reponseEnvoyeeAt: new Date().toISOString() } as never, depth: 0, ...opts })
    return { summary: `Réponse envoyée à ${s.emailSignaleur} (signalement n° ${input.id}).`, signalement: input.id }
  },
}

export const signalementActions: ActionDef[] = [traiterSignalement, modifierSignalement, envoyerReponse]

/** Après publication d’une fiche : son dernier signalement publié et non répondu (pour proposer l’envoi de la réponse). */
export async function pendingReportFor(p: Payload, placeId: number): Promise<{ id: number; email: string | null; reponse: string; lienEnvoyer: string | null } | null> {
  const r = await p.find({ collection: 'signalements' as never, where: { and: [{ place: { equals: placeId } }, { statut: { equals: 'publie' } }, { reponseEnvoyeeAt: { exists: false } }] } as never, sort: '-updatedAt', limit: 1, depth: 0, overrideAccess: true }).catch(() => null)
  const s = r?.docs[0] as unknown as { id: number; emailSignaleur?: string | null; reponse?: string | null } | undefined
  if (!s) return null
  const ref = confirmRef('envoyer_reponse_signalement', { id: s.id })
  return { id: s.id, email: s.emailSignaleur ?? null, reponse: s.reponse ?? '', lienEnvoyer: s.emailSignaleur && ref ? confirmUrl('x', ref) : null }
}
