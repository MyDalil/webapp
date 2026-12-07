import 'server-only'
import type { Payload } from 'payload'
import type { ActionContext, ActionDef } from '@/platform/actions/types'
import { ActionError, limitOf } from '@/platform/actions'
import { payloadFor } from '@/platform/actions/payload'

/**
 * Parité complète (4 déc. 2026) : les données éditables dans /admin sans action métier dédiée sont pilotables par
 * Telegram, WhatsApp et toute IA (MCP) avec les mêmes droits Payload que dans /admin.
 * Lire = libre (équipe) ; modifier une collection à brouillons = brouillon (équipe) ; appliquer, créer, publier,
 * changer un réglage = administrateur, après bouton ou lien signé (actions `admin` en écriture).
 * Le socle n'importe aucun module : il ne connaît que des noms de collections et le schéma Payload.
 */
const COLLECTIONS = [
  'events', 'missions', 'provider-reviews', 'packs', 'demandes-accompagnement', 'platforms', 'faqs', 'moments', 'leads', 'submissions', 'pages', 'reference-data',
  // God mode (8 déc. 2026, décision de Rad) : les fiches principales et les photos, tous champs éditables.
  'places', 'practitioners', 'providers', 'classifieds', 'procedures', 'representations', 'media',
] as const
const GLOBALS = ['featured-destination', 'accompagnement', 'pricing'] as const
type Coll = (typeof COLLECTIONS)[number]
type Glob = (typeof GLOBALS)[number]

const LOCKED = new Set(['id', '_status', 'createdAt', 'updatedAt', 'owner', 'member', 'user', 'internalNote', 'verification', 'verifiedAt', 'hash'])
// Champs simples, plus photos (upload : numéro de la photo), liens entre fiches, listes, groupes et position (8 déc. 2026).
const EDITABLE = new Set(['text', 'textarea', 'email', 'number', 'select', 'checkbox', 'date', 'json', 'radio', 'code', 'upload', 'relationship', 'array', 'group', 'point'])
const collInput = { type: 'string', enum: [...COLLECTIONS], description: 'events (événements), missions, provider-reviews (avis prestataires), packs, demandes-accompagnement, platforms (plateformes officielles), faqs, moments, leads (prospects), submissions (contributions et candidatures), pages (textes des pages), reference-data (référentiels), places (adresses), practitioners (praticiens), providers (prestataires), classifieds (annonces), procedures (démarches), representations (consulats, ambassades), media (photos : texte alternatif, crédit, licence).' }
const globInput = { type: 'string', enum: [...GLOBALS], description: 'featured-destination (destination à la une), accompagnement (réglages), pricing (tarifs des professionnels).' }
const champsInput = { type: 'object', description: 'Champs à changer : { nomDuChamp: nouvelleValeur }. Photo : numéro de la photo (voir changer_image). Liste ou groupe : la valeur complète. Lire d’abord avec voir_donnee.' }

type Field = { name?: string; type?: string }
const fieldsOf = (p: Payload, slug: string, global = false) =>
  ((global ? p.globals.config.find((g) => g.slug === slug)?.flattenedFields : (p.collections as unknown as Record<string, { config: { flattenedFields?: unknown; versions?: unknown } } | undefined>)[slug]?.config.flattenedFields) ?? []) as Field[]
const hasDrafts = (p: Payload, slug: string) => Boolean(((p.collections as unknown as Record<string, { config: { versions?: unknown } } | undefined>)[slug]?.config.versions as { drafts?: unknown } | undefined)?.drafts)

/** Ne garde que les champs simples existants ; renvoie aussi ceux qui sont ignorés. */
function pick(fields: Field[], champs: Record<string, unknown> | undefined) {
  const ok = new Set(fields.filter((f) => f.name && f.type && EDITABLE.has(f.type) && !LOCKED.has(f.name)).map((f) => f.name as string))
  const data = Object.fromEntries(Object.entries(champs ?? {}).filter(([k]) => ok.has(k)))
  const ignores = Object.keys(champs ?? {}).filter((k) => !ok.has(k))
  if (!Object.keys(data).length) throw new ActionError('invalid_input', `Aucun champ modifiable. Champs possibles : ${[...ok].join(', ')}`)
  return { data, ignores }
}
const short = (v: unknown) => {
  const s = JSON.stringify(v)
  return s && s.length > 6000 ? `${s.slice(0, 6000)}…` : v
}
const titleOf = (d: Record<string, unknown>) => String(d.title ?? d.titre ?? d.name ?? d.question ?? d.route ?? d.cle ?? d.subject ?? d.email ?? `n° ${d.id}`)

const lister: ActionDef<{ collection: Coll; limite?: number }> = {
  name: 'lister_donnees',
  title: 'Lister des données',
  description: 'Équipe : liste les derniers éléments d’une collection (événements, FAQ, pages, référentiels, prospects, contributions…).',
  module: 'platform',
  access: 'staff',
  readOnly: true,
  input: { type: 'object', properties: { collection: collInput, limite: { type: 'integer', minimum: 1, maximum: 50 } }, required: ['collection'] },
  async run(input, ctx) {
    const { payload, opts } = await payloadFor(ctx)
    const r = await payload.find({ collection: input.collection as never, depth: 0, limit: limitOf(input.limite), sort: '-updatedAt', draft: true, ...opts })
    return { total: r.totalDocs, resultats: (r.docs as unknown as Record<string, unknown>[]).map((d) => ({ id: d.id, titre: titleOf(d), statut: d._status ?? d.status ?? (d.published === undefined ? null : d.published ? 'publié' : 'non publié'), misAJour: d.updatedAt })) }
  },
}

const voir: ActionDef<{ collection: Coll; id: number }> = {
  name: 'voir_donnee',
  title: 'Voir une donnée',
  description: 'Équipe : affiche un élément d’une collection (dernière version, brouillon compris).',
  module: 'platform',
  access: 'staff',
  readOnly: true,
  input: { type: 'object', properties: { collection: collInput, id: { type: 'integer', minimum: 1 } }, required: ['collection', 'id'] },
  async run(input, ctx) {
    const { payload, opts } = await payloadFor(ctx)
    const d = await payload.findByID({ collection: input.collection as never, id: input.id, depth: 0, draft: true, ...opts })
    return { collection: input.collection, id: input.id, donnee: short(d) }
  },
}

const modifier: ActionDef<{ collection: Coll; id: number; champs: Record<string, unknown> }> = {
  name: 'modifier_donnee',
  title: 'Modifier en brouillon',
  description: 'Équipe : modifie des champs d’une page, d’un référentiel ou d’un événement en BROUILLON (rien n’est publié). Pour les autres collections : appliquer_donnee (administrateur).',
  module: 'platform',
  access: 'staff',
  readOnly: false,
  input: { type: 'object', properties: { collection: collInput, id: { type: 'integer', minimum: 1 }, champs: champsInput }, required: ['collection', 'id', 'champs'] },
  async run(input, ctx) {
    const { payload, opts } = await payloadFor(ctx)
    if (!hasDrafts(payload, input.collection)) throw new ActionError('forbidden', `« ${input.collection} » n’a pas de brouillon : utilisez appliquer_donnee (administrateur, confirmation).`)
    const { data, ignores } = pick(fieldsOf(payload, input.collection), input.champs)
    await payload.update({ collection: input.collection as never, id: input.id, data: data as never, draft: true, ...opts })
    return { summary: `Brouillon : ${input.collection} n° ${input.id} (${Object.keys(data).join(', ')})`, collection: input.collection, id: input.id, statut: 'brouillon', ignores }
  },
}

const appliquer: ActionDef<{ collection: Coll; id: number; champs: Record<string, unknown> }> = {
  name: 'appliquer_donnee',
  title: 'Appliquer une modification',
  description: 'Administrateur : applique et publie des champs sur un élément (fiches, photos, pages, référentiels, avis, missions…). Par MCP, un propriétaire l’exécute directement ; ailleurs, après clic signé.',
  module: 'platform',
  access: 'admin',
  readOnly: false,
  input: { type: 'object', properties: { collection: collInput, id: { type: 'integer', minimum: 1 }, champs: champsInput }, required: ['collection', 'id', 'champs'] },
  async run(input, ctx) {
    const { payload, opts } = await payloadFor(ctx)
    const { data, ignores } = pick(fieldsOf(payload, input.collection), input.champs)
    const extra = hasDrafts(payload, input.collection) ? { _status: 'published' } : {}
    await payload.update({ collection: input.collection as never, id: input.id, data: { ...data, ...extra } as never, draft: false, ...opts })
    return { summary: `Appliqué : ${input.collection} n° ${input.id} (${Object.keys(data).join(', ')})`, collection: input.collection, id: input.id, ignores }
  },
}

const creer: ActionDef<{ collection: Coll; champs: Record<string, unknown> }> = {
  name: 'creer_donnee',
  title: 'Créer un élément',
  description: 'Administrateur : crée un élément (fiche, FAQ, moment, pack, plateforme, événement, page…). Créé en brouillon quand la collection en a : publier ensuite avec publier_donnee.',
  module: 'platform',
  access: 'admin',
  readOnly: false,
  input: { type: 'object', properties: { collection: collInput, champs: champsInput }, required: ['collection', 'champs'] },
  async run(input, ctx) {
    const { payload, opts } = await payloadFor(ctx)
    const { data, ignores } = pick(fieldsOf(payload, input.collection), input.champs)
    const drafts = hasDrafts(payload, input.collection)
    const doc = (await payload.create({ collection: input.collection as never, data: data as never, draft: drafts, ...opts })) as unknown as { id: number }
    return { summary: `Créé : ${input.collection} n° ${doc.id}${drafts ? ' (brouillon)' : ''}`, collection: input.collection, id: doc.id, ignores }
  },
}

const publier: ActionDef<{ collection: Coll; id: number }> = {
  name: 'publier_donnee',
  title: 'Publier un brouillon',
  description: 'Administrateur, après confirmation : publie le dernier brouillon d’une page, d’un référentiel ou d’un événement.',
  module: 'platform',
  access: 'admin',
  readOnly: false,
  input: { type: 'object', properties: { collection: collInput, id: { type: 'integer', minimum: 1 } }, required: ['collection', 'id'] },
  async run(input, ctx) {
    const { payload, opts } = await payloadFor(ctx)
    if (!hasDrafts(payload, input.collection)) throw new ActionError('invalid_input', `« ${input.collection} » n’a pas de brouillon à publier.`)
    const draft = (await payload.findByID({ collection: input.collection as never, id: input.id, depth: 0, draft: true, ...opts })) as unknown as Record<string, unknown>
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = draft
    await payload.update({ collection: input.collection as never, id: input.id, data: { ...rest, _status: 'published' } as never, draft: false, ...opts })
    return { summary: `Publié : ${input.collection} n° ${input.id}`, collection: input.collection, id: input.id, statut: 'publié' }
  },
}

/**
 * Suppression (7 déc. 2026, demande de Saïd) : en plus des données génériques, les fiches principales, comme dans /admin.
 * Toujours confirmée par un administrateur (bouton ou lien signé, code `t`) ; corbeille 30 jours quand la collection l’a (adresses).
 */
export const DELETABLE = COLLECTIONS
type Deletable = (typeof DELETABLE)[number]

/** « Dr Démo (praticien) » : titre de la fiche et nom de sa collection, pour un message lisible. */
async function describeDoc(payload: Payload, collection: string, id: number): Promise<string> {
  const cfg = (payload.collections as unknown as Record<string, { config?: unknown } | undefined>)[collection]?.config as { admin?: { useAsTitle?: string }; labels?: { singular?: unknown } } | undefined
  const label = typeof cfg?.labels?.singular === 'string' ? cfg.labels.singular.toLowerCase() : collection
  const doc = (await payload.findByID({ collection: collection as never, id, depth: 0, overrideAccess: true, draft: true }).catch(() => null)) as Record<string, unknown> | null
  const title = doc && cfg?.admin?.useAsTitle ? doc[cfg.admin.useAsTitle] : null
  return typeof title === 'string' && title.trim() ? `${title.trim()} (${label})` : `${label} n° ${id}`
}

const supprimer: ActionDef<{ collection: Deletable; id: number }> = {
  name: 'supprimer_donnee',
  title: 'Supprimer un élément',
  description: 'Administrateur, après confirmation signée : supprime un élément — données ci-dessus, et aussi places (adresses, corbeille 30 jours), practitioners (praticiens), providers (prestataires), classifieds (annonces). Pour un praticien : suppression définitive (ou suspension réversible par modification du statut, au choix de l’équipe).',
  module: 'platform',
  access: 'admin',
  readOnly: false,
  input: { type: 'object', properties: { collection: { type: 'string', enum: [...DELETABLE] }, id: { type: 'integer', minimum: 1 } }, required: ['collection', 'id'] },
  async run(input, ctx) {
    if (!(DELETABLE as readonly string[]).includes(input.collection)) throw new Error(`Suppression impossible ici : ${input.collection}.`)
    const { payload, opts } = await payloadFor(ctx)
    const what = await describeDoc(payload, input.collection, input.id)
    await payload.delete({ collection: input.collection as never, id: input.id, ...opts })
    return { summary: `Fiche supprimée : ${what}.` }
  },
}

const voirReglage: ActionDef<{ reglage: Glob }> = {
  name: 'voir_reglage',
  title: 'Voir un réglage',
  description: 'Équipe : affiche un réglage du site (destination à la une, accompagnement).',
  module: 'platform',
  access: 'staff',
  readOnly: true,
  input: { type: 'object', properties: { reglage: globInput }, required: ['reglage'] },
  async run(input, ctx) {
    const { payload, opts } = await payloadFor(ctx)
    return { reglage: input.reglage, valeur: short(await payload.findGlobal({ slug: input.reglage as never, depth: 0, ...opts })) }
  },
}

const modifierReglage: ActionDef<{ reglage: Glob; champs: Record<string, unknown> }> = {
  name: 'modifier_reglage',
  title: 'Modifier un réglage',
  description: 'Administrateur : change des champs d’un réglage (destination à la une, accompagnement, tarifs). Par MCP, un propriétaire l’exécute directement.',
  module: 'platform',
  access: 'admin',
  readOnly: false,
  input: { type: 'object', properties: { reglage: globInput, champs: champsInput }, required: ['reglage', 'champs'] },
  async run(input, ctx: ActionContext) {
    const { payload, opts } = await payloadFor(ctx)
    const { data, ignores } = pick(fieldsOf(payload, input.reglage, true), input.champs)
    await payload.updateGlobal({ slug: input.reglage as never, data: data as never, ...opts })
    return { summary: `Réglage modifié : ${input.reglage} (${Object.keys(data).join(', ')})`, ignores }
  },
}

export const dataActions: ActionDef[] = [lister, voir, modifier, appliquer, creer, publier, supprimer, voirReglage, modifierReglage]
