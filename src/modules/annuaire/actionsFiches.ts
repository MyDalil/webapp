import 'server-only'
import type { Payload, Where } from 'payload'
import type { ActionDef } from '@/platform/actions/types'
import { ActionError, wilayaCode, wilayaLabel } from '@/platform/actions'
import { payloadFor } from '@/platform/actions/payload'
import { FICHES, ficheInput, type Fiche } from './fiches'

/**
 * Pilotage complet des fiches par la conversation (7 déc. 2026, demande de Rad : « tout faire » depuis Telegram,
 * WhatsApp, /admin, Claude ou ChatGPT). Recenser = lecture libre de l’équipe. Modifier et supprimer = administrateur,
 * un clic signé de Rad ou Saïd (opération stockée avec la liste complète). Supprimer = corbeille 30 jours, restaurable.
 */
const MAX_LOT = 200
const LOCKED = new Set(['id', 'createdAt', 'updatedAt', 'deletedAt', '_status'])
const EDITABLE = new Set(['text', 'textarea', 'email', 'number', 'select', 'checkbox', 'date', 'radio'])

type Field = { name?: string; type?: string; hasMany?: boolean; options?: ({ value: string } | string)[] }
const fieldsOf = (p: Payload, slug: Fiche) => ((p.collections[slug]?.config.flattenedFields ?? []) as unknown as Field[]).filter((f) => f.name)
const idsInput = { type: 'array', items: { type: 'integer', minimum: 1 }, maxItems: MAX_LOT, description: `Numéros des fiches (${MAX_LOT} au plus), obtenus par recenser_fiches.` }

/** Filtres simples { champ: valeur | [valeurs] } sur des champs existants. */
function whereOf(fields: Field[], filtres: Record<string, unknown> | undefined): Where[] {
  const known = new Map(fields.map((f) => [f.name as string, f]))
  const out: Where[] = []
  for (const [k, v] of Object.entries(filtres ?? {})) {
    const f = known.get(k)
    if (!f || v === undefined || v === null || v === '') throw new ActionError('invalid_input', `Filtre inconnu : ${k}. Champs possibles : ${[...known.keys()].join(', ')}`)
    out.push({ [k]: Array.isArray(v) ? { in: v } : f.hasMany ? { in: [v] } : { equals: v } })
  }
  return out
}

/** Options d’un champ de sélection (statuts…). */
const optionsOf = (f?: Field) => (f?.options ?? []).map((o) => (typeof o === 'string' ? o : o.value))

const recenser: ActionDef<{ collection: Fiche; statut?: string; wilaya?: string; texte?: string; filtres?: Record<string, unknown>; page?: number; limite?: number }> = {
  name: 'recenser_fiches',
  title: 'Recenser des fiches',
  description: 'Équipe, lecture seule : recense les fiches d’une collection, tous statuts (publié, en attente, suspendu, brouillon, démo), avec le total par statut. Filtres : statut, wilaya, texte dans le nom, filtres { champ: valeur } (ex. { "specialties": "cardiologie", "demo": true, "city": "Oran" }). 100 fiches par page. Sert à préparer une mise à jour ou une suppression en lot.',
  module: 'annuaire',
  access: 'staff',
  readOnly: true,
  input: {
    type: 'object',
    required: ['collection'],
    properties: {
      collection: ficheInput,
      statut: { type: 'string', maxLength: 40, description: 'Valeur du statut (ex. published, pending, suspended, draft).' },
      wilaya: { type: 'string', maxLength: 60, description: 'Code ou nom de wilaya.' },
      texte: { type: 'string', maxLength: 120, description: 'Mot contenu dans le nom.' },
      filtres: { type: 'object', description: 'Filtres exacts { champ: valeur ou [valeurs] }.' },
      page: { type: 'integer', minimum: 1, maximum: 1000 },
      limite: { type: 'integer', minimum: 1, maximum: 100 },
    },
  },
  async run(input, ctx) {
    const c = FICHES[input.collection]
    const { payload, opts } = await payloadFor(ctx)
    const fields = fieldsOf(payload, input.collection)
    const and: Where[] = whereOf(fields, input.filtres)
    if (input.wilaya) {
      const code = wilayaCode(input.wilaya)
      if (!code) throw new ActionError('invalid_input', `Wilaya inconnue : ${input.wilaya}.`)
      if (fields.some((f) => f.name === 'wilaya')) and.push({ wilaya: { equals: code } })
    }
    if (input.texte) and.push({ [c.title]: { like: input.texte } })
    const where: Where = { and: input.statut ? [...and, { [c.field]: { equals: input.statut } }] : and }
    const drafts = c.field === '_status'
    const r = await payload.find({ collection: input.collection, where, depth: 0, limit: input.limite ?? 100, page: input.page ?? 1, sort: '-updatedAt', draft: drafts, ...opts })
    const statuts = drafts ? ['published', 'draft'] : optionsOf(fields.find((f) => f.name === c.field))
    const parStatut: Record<string, number> = {}
    for (const s of statuts) parStatut[s] = (await payload.count({ collection: input.collection, where: { and: [...and, { [c.field]: { equals: s } }] }, draft: drafts, ...opts } as never)).totalDocs
    return {
      summary: `${r.totalDocs} fiche(s) ${input.collection}${input.statut ? ` (${input.statut})` : ''} — page ${r.page}/${r.totalPages}`,
      total: r.totalDocs,
      parStatut,
      page: r.page,
      pages: r.totalPages,
      resultats: (r.docs as unknown as Record<string, unknown>[]).map((d) => ({ id: d.id, nom: d[c.title], statut: d[c.field], ville: d.city ?? null, wilaya: wilayaLabel(d.wilaya as string | null) ?? d.wilaya ?? null, demo: d.demo ?? d.example ?? null, misAJour: d.updatedAt })),
    }
  },
}

/** Ne garde que les champs simples existants ; erreur claire sinon. */
function pick(fields: Field[], champs: Record<string, unknown> | undefined) {
  const ok = new Map(fields.filter((f) => f.type && EDITABLE.has(f.type) && !LOCKED.has(f.name as string)).map((f) => [f.name as string, f]))
  const data: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(champs ?? {})) {
    const f = ok.get(k)
    if (!f) continue
    const values = optionsOf(f)
    const list = Array.isArray(v) ? v : [v]
    if (values.length && v !== null && list.some((x) => !values.includes(String(x)))) throw new ActionError('invalid_input', `« ${k} » doit valoir : ${values.join(', ')}.`)
    data[k] = f.type === 'select' && f.hasMany && !Array.isArray(v) && v !== null ? [v] : v
  }
  const ignores = Object.keys(champs ?? {}).filter((k) => !(k in data))
  if (!Object.keys(data).length) throw new ActionError('invalid_input', `Aucun champ modifiable. Champs possibles : ${[...ok.keys()].join(', ')}`)
  return { data, ignores }
}

const modifier: ActionDef<{ collection: Fiche; ids: number[]; champs: Record<string, unknown> }> = {
  name: 'modifier_fiches',
  title: 'Modifier des fiches',
  description: `Administrateur (Rad, Saïd), un clic de confirmation : applique les mêmes champs à une ou plusieurs fiches (${MAX_LOT} au plus), publiées ou non : texte, téléphone, ville, wilaya, spécialités, statut (ex. "status": "pending" ou "suspended"), démo, vérification… Pour des valeurs différentes par fiche, un appel par fiche.`,
  module: 'annuaire',
  access: 'admin',
  readOnly: false,
  input: { type: 'object', required: ['collection', 'ids', 'champs'], properties: { collection: ficheInput, ids: idsInput, champs: { type: 'object', description: 'Champs à appliquer : { nomDuChamp: nouvelleValeur }.' } } },
  async run(input, ctx) {
    if (!input.ids.length) throw new ActionError('invalid_input', 'Aucune fiche désignée.')
    const { payload, opts } = await payloadFor(ctx)
    const { data, ignores } = pick(fieldsOf(payload, input.collection), input.champs)
    const faits: number[] = []
    const echecs: { id: number; erreur: string }[] = []
    for (const id of [...new Set(input.ids)]) {
      try {
        await payload.update({ collection: input.collection, id, data: data as never, depth: 0, ...opts })
        faits.push(id)
      } catch (e) {
        echecs.push({ id, erreur: e instanceof Error ? e.message.slice(0, 200) : String(e) })
      }
    }
    return { summary: `Modifié : ${faits.length} fiche(s) ${input.collection} (${Object.keys(data).join(', ')})${echecs.length ? ` ; ${echecs.length} échec(s)` : ''}`, collection: input.collection, faits, echecs, ignores, retour: 'restaurer (version précédente) annule une modification.' }
  },
}

/** Raison de garder une fiche liée à des engagements en cours (rendez-vous à venir, missions ouvertes). */
async function blocker(payload: Payload, collection: Fiche, id: number): Promise<string | null> {
  if (collection === 'practitioners') {
    const n = (await payload.count({ collection: 'appointments', where: { and: [{ practitioner: { equals: id } }, { status: { equals: 'confirmed' } }, { start: { greater_than: new Date().toISOString() } }] }, overrideAccess: true })).totalDocs
    return n ? `${n} rendez-vous à venir : annulez-les ou suspendez la fiche (rejeter_fiche).` : null
  }
  if (collection === 'providers') {
    const n = (await payload.count({ collection: 'missions', where: { and: [{ provider: { equals: id } }, { status: { in: ['requested', 'accepted'] } }] }, overrideAccess: true })).totalDocs
    return n ? `${n} mission(s) en cours : clôturez-les ou suspendez la fiche (rejeter_fiche).` : null
  }
  return null
}

const supprimer: ActionDef<{ collection: Fiche; ids: number[]; motif?: string }> = {
  name: 'supprimer_fiches',
  title: 'Supprimer des fiches',
  description: `Administrateur (Rad, Saïd), un clic de confirmation : supprime une ou plusieurs fiches (${MAX_LOT} au plus). Adresses, praticiens, prestataires : corbeille 30 jours, restaurables par restaurer_corbeille, puis effacées. Une fiche avec des rendez-vous à venir ou des missions en cours est gardée (motif donné). Annonces, démarches, consulats : pas de corbeille, utilisez rejeter_fiche.`,
  module: 'annuaire',
  access: 'admin',
  readOnly: false,
  input: { type: 'object', required: ['collection', 'ids'], properties: { collection: ficheInput, ids: idsInput, motif: { type: 'string', maxLength: 300, description: 'Raison, gardée dans le journal.' } } },
  async run(input, ctx) {
    const c = FICHES[input.collection]
    if (!c.trash) throw new ActionError('invalid_input', `« ${input.collection} » n’a pas de corbeille : retirez la fiche avec rejeter_fiche (réversible).`)
    if (!input.ids.length) throw new ActionError('invalid_input', 'Aucune fiche désignée.')
    const { payload, opts } = await payloadFor(ctx)
    const now = new Date().toISOString()
    const faits: number[] = []
    const gardees: { id: number; raison: string }[] = []
    for (const id of [...new Set(input.ids)]) {
      try {
        const why = await blocker(payload, input.collection, id)
        if (why) {
          gardees.push({ id, raison: why })
          continue
        }
        await payload.update({ collection: input.collection, id, data: { deletedAt: now } as never, depth: 0, ...opts })
        faits.push(id)
      } catch (e) {
        gardees.push({ id, raison: e instanceof Error ? e.message.slice(0, 200) : String(e) })
      }
    }
    return {
      summary: `Corbeille : ${faits.length} fiche(s) ${input.collection}${gardees.length ? ` ; ${gardees.length} gardée(s)` : ''}${input.motif ? ` — ${input.motif}` : ''}`,
      collection: input.collection,
      faits,
      gardees,
      restauration: `restaurer_corbeille { "collection": "${input.collection}", "id": … } pendant 30 jours.`,
    }
  },
}

export const ficheActions: ActionDef[] = [recenser, modifier, supprimer]
