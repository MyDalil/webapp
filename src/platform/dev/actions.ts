import 'server-only'
import type { Payload } from 'payload'
import type { ActionContext, ActionDef } from '@/platform/actions/types'
import { ActionError } from '@/platform/actions'
import { payload } from '@/platform/http'
import { OUTILS } from './DemandesDev'
import { LABEL, LABEL_EN_COURS, addLabel, commentIssue, createIssue, githubConfigured, issueBody, issueState } from './github'

/**
 * Demandes de développement (5 déc. 2026) — mêmes outils pour Telegram, /admin et toute IA (MCP), IA locale comprise.
 * proposer_developpement : l’IA décrit le besoin ; lancer_developpement : Rad ou Saïd, clic signé → issue `a-coder`.
 * Les outils qui codent lisent la file (demandes_developpement), prennent (prendre_demande_dev), livrent (livrer_demande_dev).
 */
const SLUG = 'demandes-dev'
type Demande = { id: number; titre: string; description: string; criteres?: string | null; statut: string; prisePar?: string | null; issue?: number | null; issueUrl?: string | null; prUrl?: string | null; demandeePar?: string | null; updatedAt?: string }

const staffOf = (ctx: ActionContext) => {
  if (ctx.principal.kind !== 'staff') throw new ActionError('forbidden', 'Réservé à l’équipe DALIL.')
  return ctx.principal
}

async function get(p: Payload, id: number): Promise<Demande> {
  const d = (await p.findByID({ collection: SLUG as never, id, depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Demande | null
  if (!d) throw new ActionError('not_found', `Demande de développement n° ${id} introuvable.`)
  return d
}

const set = async (p: Payload, id: number, data: Partial<Demande>) => (await p.update({ collection: SLUG as never, id, data: data as never, depth: 0, overrideAccess: true })) as unknown as Demande

/** Met l’état à jour depuis GitHub (issue fermée, étiquette en cours, pull request liée). */
async function sync(p: Payload, d: Demande): Promise<Demande> {
  if (!d.issue || !githubConfigured() || ['terminee', 'refusee', 'proposee'].includes(d.statut)) return d
  const s = await issueState(d.issue)
  if (!s) return d
  const statut = s.fermee ? 'terminee' : s.pr ? 'pr-ouverte' : s.enCours ? 'en-cours' : d.statut
  if (statut === d.statut && (s.pr ?? null) === (d.prUrl ?? null)) return d
  return set(p, d.id, { statut, prUrl: s.pr ?? d.prUrl ?? null })
}

const view = (d: Demande) => ({ id: d.id, titre: d.titre, statut: d.statut, prisePar: d.prisePar ?? null, issue: d.issueUrl ?? null, pr: d.prUrl ?? null, description: d.description, criteres: d.criteres ?? null })

export const devActions: ActionDef[] = [
  {
    name: 'proposer_developpement',
    title: 'Proposer un développement',
    description: 'Décrit un changement de code utile (bogue, amélioration, nouvelle fonction) : besoin précis, résultat attendu, critères d’acceptation. Rien n’est lancé avant le clic de Rad ou Saïd (lancer_developpement, demandé automatiquement). Ne code jamais toi-même.',
    module: 'platform',
    access: 'staff',
    readOnly: false,
    input: {
      type: 'object',
      required: ['titre', 'description'],
      properties: {
        titre: { type: 'string', minLength: 5, maxLength: 120 },
        description: { type: 'string', minLength: 20, maxLength: 6000 },
        criteres: { type: 'string', maxLength: 3000, description: 'Critères d’acceptation, un par ligne.' },
      },
    },
    run: async (i: { titre: string; description: string; criteres?: string }, ctx) => {
      const me = staffOf(ctx)
      const doc = (await (await payload()).create({ collection: SLUG as never, depth: 0, overrideAccess: true, data: { titre: i.titre.trim(), description: i.description.trim(), criteres: i.criteres?.trim() || null, statut: 'proposee', demandeePar: `${me.name} (${ctx.channel})` } as never })) as unknown as Demande
      return { summary: `Demande de développement n° ${doc.id} préparée : « ${doc.titre} ». À lancer.`, demande: view(doc), aConfirmer: { name: 'lancer_developpement', input: { id: doc.id }, titre: `Lancer le développement « ${doc.titre} »` } }
    },
  },
  {
    name: 'lancer_developpement',
    title: 'Lancer un développement',
    description: `Lance une demande proposée : issue GitHub étiquetée « ${LABEL} », prise par Claude Code, Codex (@codex) ou l’IA locale. Réservé à Rad ou Saïd (clic signé).`,
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', required: ['id'], properties: { id: { type: 'integer', minimum: 1 } } },
    run: async (i: { id: number }) => {
      const p = await payload()
      const d = await get(p, i.id)
      if (d.statut !== 'proposee') return { summary: `Demande n° ${d.id} déjà lancée (statut « ${d.statut} »).`, demande: view(d) }
      const issue = await createIssue(d.titre, issueBody(d))
      const next = await set(p, d.id, { statut: 'a-coder', ...(issue ? { issue: issue.number, issueUrl: issue.html_url } : {}) })
      return {
        summary: issue ? `Lancée : issue #${issue.number} (${issue.html_url}), étiquette « ${LABEL} ».` : `Lancée sans issue GitHub (${githubConfigured() ? 'GitHub injoignable' : 'jeton DALIL_GITHUB_TOKEN absent'}) : l’IA locale peut la prendre par MCP.`,
        demande: view(next),
      }
    },
  },
  {
    name: 'demandes_developpement',
    title: 'Demandes de développement',
    description: 'File des demandes de développement, état suivi sur GitHub. Par défaut : à coder et en cours. Pour un outil qui code (IA locale, Codex) : prendre la plus ancienne « a-coder ». Lecture seule.',
    module: 'platform',
    access: 'staff',
    readOnly: true,
    input: { type: 'object', properties: { statut: { type: 'string', enum: ['ouvertes', 'proposee', 'a-coder', 'en-cours', 'pr-ouverte', 'terminee', 'refusee', 'toutes'] } } },
    run: async (i: { statut?: string }) => {
      const p = await payload()
      const st = i.statut ?? 'ouvertes'
      const where = st === 'toutes' ? {} : st === 'ouvertes' ? { statut: { in: ['proposee', 'a-coder', 'en-cours', 'pr-ouverte'] } } : { statut: { equals: st } }
      const r = await p.find({ collection: SLUG as never, where: where as never, sort: 'createdAt', limit: 30, depth: 0, overrideAccess: true })
      const list: Demande[] = []
      for (const d of r.docs as unknown as Demande[]) list.push(await sync(p, d))
      return { summary: list.length ? list.map((d) => `n° ${d.id} · ${d.statut} · ${d.titre}${d.prUrl ? ` · ${d.prUrl}` : ''}`).join('\n') : 'Aucune demande.', demandes: list.map(view) }
    },
  },
  {
    name: 'prendre_demande_dev',
    title: 'Prendre une demande de développement',
    description: `Un outil qui code annonce qu’il prend une demande « a-coder » (statut en cours, étiquette « ${LABEL_EN_COURS} » sur l’issue). Ensuite : branche depuis preview, pull request vers preview.`,
    module: 'platform',
    access: 'staff',
    readOnly: false,
    input: { type: 'object', required: ['id', 'par'], properties: { id: { type: 'integer', minimum: 1 }, par: { type: 'string', enum: OUTILS.map((o) => o.value) } } },
    run: async (i: { id: number; par: string }) => {
      const p = await payload()
      const d = await get(p, i.id)
      if (d.statut !== 'a-coder') throw new ActionError('invalid_input', `Demande n° ${d.id} : statut « ${d.statut} », elle n’est pas à prendre.`)
      const next = await set(p, d.id, { statut: 'en-cours', prisePar: i.par })
      if (d.issue) {
        await addLabel(d.issue, LABEL_EN_COURS)
        await commentIssue(d.issue, `Prise par ${OUTILS.find((o) => o.value === i.par)?.label ?? i.par}.`)
      }
      return { summary: `Demande n° ${d.id} prise par ${i.par}. Branche depuis preview, pull request vers preview.`, demande: view(next), consignes: issueBody(d) }
    },
  },
  {
    name: 'livrer_demande_dev',
    title: 'Livrer une demande de développement',
    description: 'Un outil qui code signale la pull request ouverte vers preview pour une demande en cours. La revue et la fusion restent à Rad.',
    module: 'platform',
    access: 'staff',
    readOnly: false,
    input: { type: 'object', required: ['id', 'pr'], properties: { id: { type: 'integer', minimum: 1 }, pr: { type: 'string', pattern: '^https://github\\.com/.+/pull/\\d+$' } } },
    run: async (i: { id: number; pr: string }) => {
      const p = await payload()
      const d = await get(p, i.id)
      if (!['en-cours', 'a-coder'].includes(d.statut)) throw new ActionError('invalid_input', `Demande n° ${d.id} : statut « ${d.statut} ».`)
      const next = await set(p, d.id, { statut: 'pr-ouverte', prUrl: i.pr })
      if (d.issue) await commentIssue(d.issue, `Pull request : ${i.pr}`)
      return { summary: `Demande n° ${d.id} : pull request ${i.pr} à relire.`, demande: view(next) }
    },
  },
]
