import 'server-only'
import { randomBytes } from 'crypto'
import type { Payload } from 'payload'
import type { ActionContext, ActionDef } from '@/platform/actions/types'
import { OWNER_ROLES } from '@/platform/access'
import { payload as getPayload, isEmail } from '@/platform/http'
import { OpsError, requireRole, staffReq } from '@/platform/ops/context'
import { demotionBlock, evictionBlock, ROLE_NAME, TEAM_ROLES } from './team'

/**
 * Comptes de l’équipe par la conversation (7 déc. 2026, décision de Rad) : créer, modifier, retirer. Administrateurs
 * seulement, toujours après le clic signé d’un administrateur (exécuteur commun + demande gardée). Les règles de la
 * collection restent actives : invitation par email (le nouveau membre choisit son mot de passe), rôle patron donné
 * ou retiré par un patron seulement, équipe prévenue sur Telegram, journal d’audit.
 */
type UserRow = { id: number; name?: string | null; email?: string | null; role?: string | null }

async function findAccount(p: Payload, ref: { id?: number; email?: string }): Promise<UserRow> {
  if (ref.id) {
    const u = (await p.findByID({ collection: 'users', id: ref.id, depth: 0, overrideAccess: true }).catch(() => null)) as unknown as UserRow | null
    if (u) return u
  }
  if (ref.email) {
    const { docs } = await p.find({ collection: 'users', where: { email: { equals: ref.email.trim().toLowerCase() } }, limit: 1, depth: 0, overrideAccess: true })
    if (docs[0]) return docs[0] as unknown as UserRow
  }
  throw new OpsError('Compte introuvable. Donnez son email.')
}

const owners = async (p: Payload) => (await p.count({ collection: 'users', where: { role: { in: [...OWNER_ROLES] } }, overrideAccess: true })).totalDocs
const meId = (ctx: ActionContext) => (ctx.principal.kind === 'staff' ? ctx.principal.userId : 0)
const view = (u: UserRow) => ({ id: u.id, nom: u.name, email: u.email, role: ROLE_NAME[String(u.role)] ?? u.role })
const roleInput = { type: 'string', enum: [...TEAM_ROLES], description: 'patron, admin (mêmes droits), editor (rédacteur : prépare, ne publie pas), conseiller (accompagnement seulement).' }
const who = { id: { type: 'integer', minimum: 1 }, email: { type: 'string', description: 'Email du compte (si pas de numéro).' } }

export const teamActions: ActionDef[] = [
  {
    name: 'lister_comptes_equipe',
    title: 'Voir les comptes de l’équipe',
    description: 'Administrateur : liste des comptes de l’équipe (numéro, nom, email, rôle).',
    module: 'platform',
    access: 'admin',
    readOnly: true,
    input: { type: 'object', properties: {} },
    async run(_input, ctx) {
      requireRole(ctx, 'admin')
      const { docs } = await (await getPayload()).find({ collection: 'users', limit: 100, depth: 0, sort: 'name', overrideAccess: true, pagination: false })
      return { comptes: (docs as unknown as UserRow[]).map(view) }
    },
  },
  {
    name: 'creer_compte_equipe',
    title: 'Créer un compte d’équipe',
    description: 'Administrateur, après clic signé : crée un accès à /admin. Le nouveau membre reçoit un email pour choisir son mot de passe. Rôle par défaut : editor (rédacteur).',
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: {
      type: 'object',
      required: ['email', 'nom'],
      properties: { email: { type: 'string' }, nom: { type: 'string', maxLength: 80 }, role: roleInput, telegramId: { type: 'string' }, whatsappPhone: { type: 'string', description: 'Format +213…' } },
    },
    async run(input: { email: string; nom: string; role?: string; telegramId?: string; whatsappPhone?: string }, ctx) {
      requireRole(ctx, 'admin')
      const email = input.email.trim().toLowerCase()
      if (!isEmail(email)) throw new OpsError(`Email invalide : ${input.email}.`)
      const p = await getPayload()
      const { totalDocs } = await p.count({ collection: 'users', where: { email: { equals: email } }, overrideAccess: true })
      if (totalDocs) throw new OpsError(`${email} a déjà un compte. Pour changer son rôle : modifier_compte_equipe.`)
      const req = await staffReq(p, ctx)
      const data = { email, name: input.nom.trim(), role: input.role ?? 'editor', password: randomBytes(24).toString('base64url'), ...(input.telegramId ? { telegramId: input.telegramId } : {}), ...(input.whatsappPhone ? { whatsappPhone: input.whatsappPhone } : {}) }
      const u = (await p.create({ collection: 'users', data: data as never, req, overrideAccess: false, depth: 0 })) as unknown as UserRow
      return { summary: `Compte créé : ${u.name} (${ROLE_NAME[String(u.role)]}). Invitation envoyée à ${u.email}.`, compte: view(u) }
    },
  },
  {
    name: 'modifier_compte_equipe',
    title: 'Modifier un compte d’équipe',
    description: 'Administrateur, après clic signé : change le nom, l’email, le rôle, l’identifiant Telegram ou le numéro WhatsApp d’un compte. Le titulaire est prévenu par email d’un changement d’email.',
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: {
      type: 'object',
      properties: { ...who, nom: { type: 'string', maxLength: 80 }, nouvelEmail: { type: 'string' }, role: roleInput, telegramId: { type: 'string' }, whatsappPhone: { type: 'string' } },
    },
    async run(input: { id?: number; email?: string; nom?: string; nouvelEmail?: string; role?: string; telegramId?: string; whatsappPhone?: string }, ctx) {
      requireRole(ctx, 'admin')
      const p = await getPayload()
      const u = await findAccount(p, input)
      const block = demotionBlock(u, input.role, await owners(p))
      if (block) throw new OpsError(block)
      if (input.nouvelEmail && !isEmail(input.nouvelEmail)) throw new OpsError(`Email invalide : ${input.nouvelEmail}.`)
      const data: Record<string, unknown> = {}
      if (input.nom) data.name = input.nom.trim()
      if (input.nouvelEmail) data.email = input.nouvelEmail.trim().toLowerCase()
      if (input.role) data.role = input.role
      if (input.telegramId !== undefined) data.telegramId = input.telegramId || null
      if (input.whatsappPhone !== undefined) data.whatsappPhone = input.whatsappPhone || null
      if (!Object.keys(data).length) throw new OpsError('Rien à changer : précisez le nom, l’email, le rôle, Telegram ou WhatsApp.')
      const req = await staffReq(p, ctx)
      const after = (await p.update({ collection: 'users', id: u.id, data: data as never, req, overrideAccess: false, depth: 0 })) as unknown as UserRow
      return { summary: `Compte modifié : ${after.name} (${ROLE_NAME[String(after.role)]}).`, compte: view(after) }
    },
  },
  {
    name: 'retirer_compte_equipe',
    title: 'Retirer un compte d’équipe',
    description: 'Administrateur, après clic signé : supprime un accès à /admin (départ, compte compromis). Jamais son propre compte ni le dernier administrateur. Le journal d’audit garde la trace.',
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', properties: who },
    async run(input: { id?: number; email?: string }, ctx) {
      requireRole(ctx, 'admin')
      const p = await getPayload()
      const u = await findAccount(p, input)
      const block = evictionBlock(u, meId(ctx), await owners(p))
      if (block) throw new OpsError(block)
      const req = await staffReq(p, ctx)
      await p.delete({ collection: 'users', id: u.id, req, overrideAccess: false })
      return { summary: `Compte retiré : ${u.name} (${u.email}). Il ne peut plus se connecter.` }
    },
  },
]
