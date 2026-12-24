import 'server-only'
import { createHash } from 'node:crypto'
import { sql } from '@payloadcms/db-postgres'
import { ActionError } from '@/platform/actions/run'
import { payload } from '@/platform/http'
import { createIssue, findIssue, githubActor, githubRepo, macRelay, publicTicket, readyIssue, verifiedPull, type Attempt } from './github'

type Brief = { titre: string; description: string; criteres: string | null }
export type Proposal = { titre: string; description: string; criteres?: string; cleIdempotence?: string }
export type Demande = Brief & {
  id: number
  statut: string
  prisePar: string | null
  priseParCompte: number | null
  blocage: string | null
  tentativeDev: number
  issue: number | null
  issueUrl: string | null
  prUrl: string | null
  marker: string | null
  auteur: number | null
  tentative: string | null
  approbation: string | null
  empreinte: string | null
  updatedAt: string
}
type Db = { drizzle: { execute: (q: unknown) => Promise<{ rows: Demande[] }> } }
async function rows(q: unknown) {
  try {
    return (await ((await payload()).db as unknown as Db).drizzle.execute(q)).rows
  } catch {
    // Les exceptions SQL peuvent contenir le texte confidentiel d’une demande.
    throw new ActionError('failed', 'File de développement indisponible. Réessayez la même demande pour retrouver son état.')
  }
}
const one = async (q: unknown): Promise<Demande | undefined> => (await rows(q))[0]

const fields = sql`id, titre, description, criteres, statut, prise_par AS "prisePar", prise_par_compte AS "priseParCompte",
  blocage_dev AS blocage, tentative_dev AS "tentativeDev", issue::int AS issue, issue_url AS "issueUrl", pr_url AS "prUrl", marqueur_dev::text AS marker,
  auteur_github::float8 AS auteur, tentative_github::text AS tentative, approbation_dev AS approbation,
  empreinte_dev AS empreinte, updated_at::text AS "updatedAt"`

const hash = (...values: unknown[]) => createHash('sha256').update(JSON.stringify(values)).digest('hex')
const fingerprint = (d: Brief) => hash(d.titre, d.description, d.criteres)
const approval = (d: Brief & { id: number }) => hash(githubRepo(), d.id, fingerprint(d))
const unchanged = (d: Demande) => sql`id = ${d.id} AND titre = ${d.titre} AND description = ${d.description} AND criteres IS NOT DISTINCT FROM ${d.criteres}`

export async function get(id: number) {
  const d = await one(sql`SELECT ${fields} FROM demandes_dev WHERE id = ${id}`)
  if (!d) throw new ActionError('not_found', `Demande de développement n° ${id} introuvable.`)
  return d
}

export async function list(statut: string, approvedOnly = false) {
  const where = statut === 'toutes' ? sql`TRUE` : statut === 'ouvertes'
    ? sql`statut IN ('proposee', 'a-coder', 'en-cours', 'pr-ouverte')` : sql`statut = ${statut}`
  const restriction = approvedOnly
    ? sql`AND marqueur_dev IS NOT NULL AND ((issue IS NULL AND auteur_github IS NULL AND statut = 'proposee')
      OR (issue IS NOT NULL AND statut IN ('a-coder', 'en-cours', 'pr-ouverte', 'terminee')))`
    : sql``
  const docs = await rows(sql`SELECT ${fields} FROM demandes_dev WHERE ${where} ${restriction} ORDER BY created_at, id LIMIT 30`)
  return approvedOnly ? docs.filter((d) => waitingForMac(d) || linked(d)) : docs
}

export async function propose(input: Proposal, userId: number, actor: string) {
  const d = { titre: input.titre.trim(), description: input.description.trim(), criteres: input.criteres?.trim() || null }
  const key = input.cleIdempotence?.trim()
  if (d.titre.length < 5 || d.description.length < 20 || key === '')
    throw new ActionError('invalid_input', 'Précisez le titre, le besoin et, si fournie, une clé non vide.')
  const digest = fingerprint(d)
  const order = key ? hash(userId, 'clé', key) : hash(userId, 'contenu', digest)
  const created = await one(sql`INSERT INTO demandes_dev (titre, description, criteres, demandee_par, ordre_dev, empreinte_dev)
    VALUES (${d.titre}, ${d.description}, ${d.criteres}, ${actor}, ${order}, ${digest})
    ON CONFLICT (ordre_dev) DO NOTHING RETURNING ${fields}`)
  if (created) return { doc: created, rejoue: false }
  // Une deuxième instruction voit aussi la transaction concurrente qui a emporté l’insertion.
  const doc = await one(sql`SELECT ${fields} FROM demandes_dev WHERE ordre_dev = ${order}`)
  if (!doc || doc.empreinte !== digest || fingerprint(doc) !== digest)
    throw new ActionError('invalid_input', 'Clé déjà associée à un contenu différent. Vérifiez la demande initiale.')
  return { doc, rejoue: true }
}

function signed(d: Demande): d is Demande & { marker: string; tentative: string } {
  return !!d.marker && !!d.tentative && d.approbation === approval(d)
}

export function waitingForMac(d: Demande) {
  return d.statut === 'proposee' && !d.issue && !d.auteur && githubRepo() === 'MyDalil/webapp' && signed(d)
}

function approved(d: Demande): d is Demande & Attempt {
  return signed(d) && !!d.auteur
}

export async function approvedJob(id: number, issue: number, marker: string): Promise<Brief | null> {
  const d = await one(sql`SELECT ${fields} FROM demandes_dev WHERE id = ${id} AND statut = 'a-coder'`)
  if (!d || !linked(d) || d.issue !== issue || d.marker !== marker || d.blocage) return null
  return { titre: d.titre, description: d.description, criteres: d.criteres }
}

export async function activeJobs() {
  const jobs = await rows(sql`SELECT ${fields} FROM demandes_dev WHERE marqueur_dev IS NOT NULL
    AND (statut IN ('proposee', 'a-coder', 'en-cours', 'pr-ouverte')
      OR (statut = 'terminee' AND pr_url IS NOT NULL AND updated_at > now() - interval '7 days')) ORDER BY updated_at ASC`)
  return jobs.filter(signed).map((d) => ({
    id: d.id, titre: d.titre, statut: d.statut, issue: d.issue, prUrl: d.prUrl, marker: d.marker,
    updatedAt: new Date(d.updatedAt).toISOString(), blocage: d.blocage, attenteMac: waitingForMac(d), tentativeDev: d.tentativeDev,
  }))
}

type Launch = { doc: Demande; rejoue: boolean; cause?: string }
async function attach(d: Demande & Attempt, issue: Awaited<ReturnType<typeof findIssue>>, rejoue: boolean): Promise<Launch> {
  const cause = !issue ? 'Retour GitHub incertain. Aucun second envoi.' : !readyIssue(issue) ? 'Issue fermée ou étiquette a-coder absente.' : null
  if (cause || !issue) {
    const doc = await get(d.id)
    return { doc, rejoue, cause: doc.statut === 'proposee' ? cause ?? undefined : undefined }
  }
  const saved = await one(sql`UPDATE demandes_dev SET statut = 'a-coder', issue = ${issue.number}, issue_url = ${issue.html_url}, updated_at = now()
    WHERE ${unchanged(d)} AND statut = 'proposee' AND marqueur_dev = ${d.marker} AND issue IS NULL RETURNING ${fields}`)
  const doc = saved ?? await get(d.id)
  return { doc, rejoue: rejoue || !saved, cause: doc.issue === issue.number ? undefined : 'Demande modifiée pendant le lancement.' }
}

/** Reprise uniquement en lecture chez GitHub, même après un redémarrage ou un timeout. */
export async function recoverLaunch(id: number): Promise<Launch> {
  const d = await get(id)
  if (d.statut !== 'proposee') return { doc: d, rejoue: true }
  if (waitingForMac(d)) return { doc: d, rejoue: true }
  if (!approved(d)) return { doc: d, rejoue: true, cause: 'Contenu modifié ou lancement non autorisé.' }
  return attach(d, await findIssue(d), true)
}

export async function launch(id: number): Promise<Launch> {
  const d = await get(id)
  if (d.marker || d.statut !== 'proposee') return recoverLaunch(id)
  if (d.empreinte && d.empreinte !== fingerprint(d))
    return { doc: d, rejoue: true, cause: 'Contenu modifié depuis la proposition. Soumettez une nouvelle demande à validation.' }
  const relay = macRelay()
  const actor = relay ? null : await githubActor()
  if (!relay && !actor) return { doc: d, rejoue: false, cause: 'Accès GitHub indisponible. Vérifiez le jeton et ses droits.' }
  // Le droit d’émettre l’unique POST est acquis en base AVANT tout effet externe.
  const reserved = await one(sql`UPDATE demandes_dev SET marqueur_dev = gen_random_uuid(), tentative_github = now(),
    auteur_github = ${actor}, approbation_dev = ${approval(d)}, updated_at = now()
    WHERE ${unchanged(d)} AND statut = 'proposee' AND issue IS NULL AND marqueur_dev IS NULL RETURNING ${fields}`)
  if (reserved && relay && waitingForMac(reserved)) return { doc: reserved, rejoue: false }
  if (!reserved || !approved(reserved)) return recoverLaunch(id)
  const { issue, refused, status } = await createIssue(reserved)
  if (refused) {
    // Réponse de refus explicite uniquement. Une erreur 5xx ou un délai dépassé garde le verrou.
    const reset = await one(sql`UPDATE demandes_dev SET marqueur_dev = NULL, tentative_github = NULL, auteur_github = NULL,
      approbation_dev = NULL, updated_at = now() WHERE id = ${id} AND statut = 'proposee' AND marqueur_dev = ${reserved.marker}
      AND issue IS NULL RETURNING ${fields}`)
    return { doc: reset ?? await get(id), rejoue: false, cause: `Création refusée par GitHub (HTTP ${status}).` }
  }
  return attach(reserved, issue ?? await findIssue(reserved), false)
}

/** Une seule remise du corps à gh. L’identité de l’auteur est fixée avant d’émettre l’ordre. */
export async function reserveTicket(id: number, auteur: number): Promise<Launch & { ticket?: ReturnType<typeof publicTicket> }> {
  const d = await get(id)
  if (githubRepo() !== 'MyDalil/webapp' || !signed(d) || !Number.isSafeInteger(auteur) || auteur < 1)
    throw new ActionError('forbidden', 'Réservation limitée à une demande validée du dépôt public MyDalil.')
  if (waitingForMac(d)) {
    const saved = await one(sql`UPDATE demandes_dev SET auteur_github = ${auteur}, tentative_github = now(), updated_at = now()
      WHERE ${unchanged(d)} AND statut = 'proposee' AND marqueur_dev = ${d.marker} AND auteur_github IS NULL AND issue IS NULL
      RETURNING ${fields}`)
    if (saved && approved(saved)) return { doc: saved, rejoue: false, ticket: publicTicket(saved) }
  }
  return recoverLaunch(id)
}

function linked(d: Demande): d is Demande & Attempt & { issue: number } {
  return approved(d) && !!d.issue && d.issueUrl === `https://github.com/${githubRepo()}/issues/${d.issue}`
}

export async function claim(id: number, par: string, userId: number, tentative = 1) {
  const d = await get(id)
  if (!linked(d)) throw new ActionError('forbidden', 'Cette demande n’a pas d’approbation valide.')
  const saved = await one(sql`UPDATE demandes_dev SET statut = 'en-cours', prise_par = ${par}, prise_par_compte = ${userId}, updated_at = now()
    WHERE ${unchanged(d)} AND statut = 'a-coder' AND marqueur_dev = ${d.marker} AND issue = ${d.issue}
    AND tentative_dev = ${tentative} AND pr_url IS NULL RETURNING ${fields}`)
  const doc = saved ?? await get(id)
  if (!linked(doc) || doc.statut !== 'en-cours' || doc.prisePar !== par || doc.priseParCompte !== userId || doc.tentativeDev !== tentative)
    throw new ActionError('invalid_input', `Demande n° ${id} indisponible ou déjà prise par un autre agent.`)
  return { doc, rejoue: !saved }
}

export async function reportBlock(id: number, cause: string, userId: number, tentative = 1) {
  const saved = await one(sql`UPDATE demandes_dev SET blocage_dev = ${cause}, updated_at = now()
    WHERE id = ${id} AND statut = 'en-cours' AND prise_par_compte = ${userId}
    AND tentative_dev = ${tentative} AND blocage_dev IS NULL RETURNING ${fields}`)
  const doc = saved ?? await get(id)
  if (doc.statut !== 'en-cours' || doc.priseParCompte !== userId || doc.blocage !== cause || doc.tentativeDev !== tentative)
    throw new ActionError('forbidden', 'Seul le compte ayant pris la demande en cours peut signaler son blocage.')
  return { doc, rejoue: !saved }
}

/** Reprise explicite par un propriétaire. Une ancienne confirmation ne peut pas reprendre une tentative ultérieure. */
export async function resume(id: number, tentative: number) {
  const d = await get(id)
  if (!linked(d)) throw new ActionError('forbidden', 'Cette demande n’a pas d’approbation valide.')
  const saved = await one(sql`UPDATE demandes_dev SET statut = 'a-coder', prise_par = NULL, prise_par_compte = NULL,
    blocage_dev = NULL, tentative_dev = tentative_dev + 1, updated_at = now()
    WHERE ${unchanged(d)} AND statut = 'en-cours' AND marqueur_dev = ${d.marker} AND issue = ${d.issue}
    AND pr_url IS NULL AND tentative_dev = ${tentative}
    AND (blocage_dev IS NOT NULL OR updated_at < now() - interval '1 hour') RETURNING ${fields}`)
  const doc = saved ?? await get(id)
  if (!linked(doc) || doc.statut !== 'a-coder' || doc.blocage || doc.tentativeDev !== tentative + 1)
    throw new ActionError('invalid_input', 'Aucun blocage de cette tentative à reprendre. Vérifiez le travail en cours.')
  return { doc, rejoue: !saved }
}

async function linkPull(d: Demande & Attempt & { issue: number }, url: string, merged: boolean) {
  return one(sql`UPDATE demandes_dev SET pr_url = ${url}, statut = ${merged ? 'terminee' : 'pr-ouverte'}, blocage_dev = NULL, updated_at = now()
    WHERE ${unchanged(d)} AND marqueur_dev = ${d.marker} AND issue = ${d.issue}
    AND (pr_url IS NULL OR pr_url = ${url}) AND statut = ${d.statut} AND tentative_dev = ${d.tentativeDev} RETURNING ${fields}`)
}

export async function deliver(id: number, url: string, userId: number, tentative = 1) {
  const d = await get(id)
  if (!linked(d) || d.priseParCompte !== userId || d.tentativeDev !== tentative)
    throw new ActionError('forbidden', 'Livraison réservée au compte ayant pris la demande approuvée.')
  if (d.prUrl === url && ['pr-ouverte', 'terminee'].includes(d.statut)) return { doc: d, rejoue: true }
  if (d.statut !== 'en-cours' || d.prUrl)
    throw new ActionError('invalid_input', 'Livraison impossible. Vérifiez la demande et sa pull request existante.')
  const pr = await verifiedPull(d, url)
  if (pr?.state !== 'open')
    throw new ActionError('invalid_input', 'Pull request ouverte non vérifiable. Vérifiez le dépôt, les branches, les deux lignes de référence et les droits GitHub.')
  const saved = await linkPull(d, url, false)
  const doc = saved ?? await get(id)
  if (doc.prUrl !== url) throw new ActionError('invalid_input', 'Demande modifiée ou autre pull request déjà liée.')
  return { doc, rejoue: !saved }
}

/** Seule la fusion d’une PR vérifiée marque la fin du développement. Fermer une issue ne suffit pas. */
export async function syncJob(id: number) {
  const d = await get(id)
  if (!linked(d) || !['en-cours', 'pr-ouverte'].includes(d.statut)) return d
  const pr = await verifiedPull(d, d.prUrl)
  if (!pr || (!pr.merged_at && (pr.state !== 'open' || d.prUrl))) return d
  return await linkPull(d, pr.html_url, !!pr.merged_at) ?? await get(id)
}
