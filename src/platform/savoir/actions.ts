import 'server-only'
import type { ActionContext, ActionDef } from '@/platform/actions/types'
import { ActionError } from '@/platform/actions'
import { payload } from '@/platform/http'
import { confirmRef, confirmUrl } from '@/platform/telegram/callback'
import { clearPending, currentThread, record } from '@/platform/threads/store'
import { getSavoir, memeTitre, norm, SLUG, type Savoir, type Statut } from './store'

/**
 * Savoir-faire de l’agent (5 déc. 2026) — mêmes outils pour Telegram, WhatsApp, toute IA (MCP) et /admin.
 * Proposer : l’équipe ou l’agent. Valider, refuser, retirer : patron ou admin (Saïd, Rad), toujours par clic signé à
 * distance (exécuteur commun : écriture `admin` refusée sans `confirmed`). Un savoir-faire guide l’agent ; il ne
 * change aucun droit.
 */
const QUESTION = 'Souhaites-tu que je mette ça en place ?'
const REFUS_JOURS = 90

const staffOf = (ctx: ActionContext) => {
  if (ctx.principal.kind !== 'staff') throw new ActionError('forbidden', 'Réservé à l’équipe DALIL.')
  return ctx.principal
}

const relId = (v: unknown) => (v && typeof v === 'object' ? Number((v as { id: unknown }).id) : v == null ? null : Number(v))

const view = (s: Savoir) => ({
  id: s.id,
  titre: s.titre,
  statut: s.statut,
  portee: s.portee,
  quand: s.quand,
  consigne: s.consigne,
  motsCles: s.motsCles ?? null,
  remplace: relId(s.remplace),
  proposePar: s.proposePar ?? null,
  decideLe: s.decideLe ?? null,
  usages: s.usages ?? 0,
  dernierUsage: s.dernierUsage ?? null,
})

async function find(id: number): Promise<Savoir> {
  const s = await getSavoir(await payload(), id)
  if (!s) throw new ActionError('not_found', `Savoir-faire n° ${id} introuvable.`)
  return s
}

async function decide(ctx: ActionContext, id: number, from: Statut[], to: Statut): Promise<Savoir> {
  const me = staffOf(ctx)
  const s = await find(id)
  if (!from.includes(s.statut)) throw new ActionError('invalid_input', `Savoir-faire n° ${id} : statut « ${s.statut} », action impossible.`)
  const p = await payload()
  const doc = (await p.update({ collection: SLUG as never, id, data: { statut: to, validePar: me.userId, decideLe: new Date().toISOString() } as never, depth: 0, overrideAccess: true })) as unknown as Savoir
  return doc
}

const ID = { type: 'object', properties: { id: { type: 'integer', minimum: 1, description: 'Numéro du savoir-faire.' } }, required: ['id'] }

export const savoirActions: ActionDef[] = [
  {
    name: 'proposer_savoir_faire',
    title: 'Proposer un savoir-faire',
    description: `Enregistre une façon de faire à réutiliser (même type de demande, même correction, préférence de l’équipe) et demande à Rad ou Saïd : « ${QUESTION} ». Rien ne s’applique avant leur clic. Pour améliorer un savoir-faire existant, passer son numéro dans « remplace ». À appeler au plus une fois par demande, après avoir fait le travail.`,
    module: 'platform',
    access: 'staff',
    readOnly: false,
    input: {
      type: 'object',
      properties: {
        titre: { type: 'string', minLength: 5, maxLength: 120, description: 'Une phrase : ce que l’agent fera.' },
        quand: { type: 'string', minLength: 5, maxLength: 600, description: 'La demande ou la situation qui déclenche ce savoir-faire.' },
        consigne: { type: 'string', minLength: 10, maxLength: 2000, description: 'Les étapes, avec les noms exacts des outils.' },
        motsCles: { type: 'string', maxLength: 200, description: 'Mots-clés séparés par des virgules.' },
        portee: { type: 'string', enum: ['si_pertinent', 'toujours'], description: '« toujours » seulement pour une règle générale de l’équipe (ton, format).' },
        remplace: { type: 'integer', minimum: 1, description: 'Numéro du savoir-faire validé que celui-ci améliore.' },
      },
      required: ['titre', 'quand', 'consigne'],
    },
    run: async (i: { titre: string; quand: string; consigne: string; motsCles?: string; portee?: 'si_pertinent' | 'toujours'; remplace?: number }, ctx) => {
      const me = staffOf(ctx)
      const p = await payload()
      if (i.remplace) {
        const old = await find(i.remplace)
        if (old.statut !== 'valide') throw new ActionError('invalid_input', `Le savoir-faire n° ${i.remplace} n’est pas en place.`)
      }
      // Doublons : même titre déjà en place, déjà proposé, ou refusé récemment.
      const near = (await p.find({ collection: SLUG as never, where: { statut: { in: ['propose', 'valide', 'refuse'] } } as never, sort: '-updatedAt', limit: 300, depth: 0, overrideAccess: true, pagination: false })).docs as unknown as Savoir[]
      const same = near.find((s) => memeTitre(s.titre, i.titre) && s.id !== i.remplace)
      if (same?.statut === 'valide') return { summary: `Déjà en place : savoir-faire n° ${same.id} « ${same.titre} ».`, savoirFaire: view(same) }
      if (same?.statut === 'refuse' && same.updatedAt && Date.now() - Date.parse(same.updatedAt) < REFUS_JOURS * 864e5)
        throw new ActionError('invalid_input', `Refusé le ${String(same.decideLe ?? same.updatedAt).slice(0, 10)} (n° ${same.id}). Ne pas reproposer.`)
      const thread = await currentThread(p, me.userId, ctx.channel).catch(() => null)
      const doc = same?.statut === 'propose'
        ? same
        : ((await p.create({
            collection: SLUG as never,
            depth: 0,
            overrideAccess: true,
            data: {
              titre: i.titre.trim(),
              quand: i.quand.trim(),
              consigne: i.consigne.trim(),
              motsCles: i.motsCles?.trim() || null,
              portee: i.portee ?? 'si_pertinent',
              statut: 'propose',
              remplace: i.remplace ?? null,
              proposePar: `${me.name} (${ctx.channel})`,
              origine: `${ctx.channel}${thread ? ` · fil n° ${thread.id}` : ''}`,
            } as never,
          })) as unknown as Savoir)
      const ref = confirmRef('valider_savoir_faire', { id: doc.id })
      const refus = confirmRef('refuser_savoir_faire', { id: doc.id })
      const lien = ref ? confirmUrl('x', ref) : null
      const lienRefus = refus ? confirmUrl('x', refus) : null
      // IA par MCP ou /admin : le lien à ouvrir reste visible dans le fil (Telegram et WhatsApp ont leurs boutons).
      if (thread && lien && ref && ctx.channel !== 'telegram' && ctx.channel !== 'whatsapp')
        await record(p, thread, { channel: ctx.channel, step: { kind: 'confirmation', channel: ctx.channel, text: `Savoir-faire proposé : ${doc.titre}`, ref, link: lien }, pending: [{ label: `Valider le savoir-faire n° ${doc.id}`, link: lien, ref }] }).catch(() => null)
      return {
        summary: `Savoir-faire n° ${doc.id} proposé : « ${doc.titre} ». En attente de Rad ou Saïd.`,
        question: QUESTION,
        savoirFaire: view(doc),
        aConfirmer: { name: 'valider_savoir_faire', input: { id: doc.id }, titre: doc.titre },
        lien,
        lienRefus,
        reserve: 'Lien signé, usage unique, 7 jours, compte patron ou admin connecté.',
      }
    },
  },
  {
    name: 'valider_savoir_faire',
    title: 'Mettre en place un savoir-faire',
    description: 'Valide un savoir-faire proposé : l’agent l’appliquera ensuite sur tous les canaux. S’il en remplace un, l’ancien est retiré. Réservé à Rad ou Saïd (clic signé).',
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: ID,
    run: async (i: { id: number }, ctx) => {
      const doc = await decide(ctx, i.id, ['propose', 'refuse'], 'valide')
      const old = relId(doc.remplace)
      if (old) {
        const p = await payload()
        const prev = await getSavoir(p, old)
        if (prev?.statut === 'valide') await p.update({ collection: SLUG as never, id: old, data: { statut: 'retire', decideLe: new Date().toISOString() } as never, depth: 0, overrideAccess: true })
      }
      return { summary: `En place : « ${doc.titre} » (n° ${doc.id}). Je l’applique désormais.${old ? ` Remplace le n° ${old}.` : ''}`, savoirFaire: view(doc) }
    },
  },
  {
    name: 'refuser_savoir_faire',
    title: 'Refuser un savoir-faire',
    description: 'Refuse un savoir-faire proposé. Il est gardé 90 jours pour ne pas être reproposé. Réservé à Rad ou Saïd.',
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: ID,
    run: async (i: { id: number }, ctx) => {
      const doc = await decide(ctx, i.id, ['propose'], 'refuse')
      const ref = confirmRef('valider_savoir_faire', { id: doc.id })
      if (ref && ctx.principal.kind === 'staff') await clearPending(await payload(), ctx.principal.userId, ref).catch(() => null)
      return { summary: `Refusé : « ${doc.titre} » (n° ${doc.id}). Je ne le reproposerai pas.`, savoirFaire: view(doc) }
    },
  },
  {
    name: 'retirer_savoir_faire',
    title: 'Retirer un savoir-faire',
    description: 'Retire un savoir-faire en place : l’agent cesse de l’appliquer. L’historique est gardé. Réservé à Rad ou Saïd (clic signé).',
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: ID,
    run: async (i: { id: number }, ctx) => {
      const doc = await decide(ctx, i.id, ['valide'], 'retire')
      return { summary: `Retiré : « ${doc.titre} » (n° ${doc.id}). Je ne l’applique plus.`, savoirFaire: view(doc) }
    },
  },
  {
    name: 'lister_savoir_faire',
    title: 'Savoir-faire de l’agent',
    description: 'Liste ce que l’agent a appris : savoir-faire en place (par défaut), proposés, refusés ou retirés, avec consigne et nombre d’utilisations. Une IA branchée au MCP l’appelle en début de conversation et applique les savoir-faire en place.',
    module: 'platform',
    access: 'staff',
    readOnly: true,
    input: {
      type: 'object',
      properties: {
        statut: { type: 'string', enum: ['valide', 'propose', 'refuse', 'retire', 'tous'], description: 'Défaut : valide.' },
        recherche: { type: 'string', maxLength: 80, description: 'Mot du titre, du déclencheur ou des mots-clés.' },
        id: { type: 'integer', minimum: 1, description: 'Un seul savoir-faire.' },
      },
    },
    run: async (i: { statut?: Statut | 'tous'; recherche?: string; id?: number }, ctx) => {
      staffOf(ctx)
      if (i.id) return { total: 1, savoirFaire: [view(await find(i.id))] }
      const statut = i.statut ?? 'valide'
      const r = await (await payload()).find({ collection: SLUG as never, where: (statut === 'tous' ? {} : { statut: { equals: statut } }) as never, sort: '-updatedAt', limit: 200, depth: 0, overrideAccess: true, pagination: false })
      let list = r.docs as unknown as Savoir[]
      const q = i.recherche ? norm(i.recherche) : ''
      if (q) list = list.filter((s) => norm(`${s.titre} ${s.quand} ${s.motsCles ?? ''}`).includes(q))
      return { total: list.length, savoirFaire: list.slice(0, 50).map(view) }
    },
  },
]
