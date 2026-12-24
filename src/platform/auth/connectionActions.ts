import 'server-only'
import { ActionError, allowed, type ActionContext, type ActionDef } from '@/platform/actions'
import { listConnections, revokeConnection } from '@/platform/oauth/connections'
import { stripInvisible } from '@/platform/security/untrusted'

/** Une application ne gère jamais ses propres autorisations. L’identité vient exclusivement de la session ou du bot. */
function account(ctx: ActionContext) {
  if (ctx.agent || !['admin', 'telegram'].includes(ctx.channel) || ctx.principal.kind !== 'staff' || !allowed('staff', ctx.principal)) {
    throw new ActionError('forbidden', 'Gérez vos connexions dans l’administration ou par /acces sur Telegram.')
  }
  return ctx.principal.userId
}

export const connectionActions: ActionDef[] = [
  {
    name: 'mes_connexions_mcp',
    title: 'Voir mes connexions IA',
    description: 'Affiche les applications connectées à mon compte et leurs droits.',
    module: 'platform',
    access: 'staff',
    readOnly: true,
    input: { type: 'object', properties: {} },
    async run(_, ctx) {
      const list = await listConnections(account(ctx))
      return list.map(({ id, client, rights, lastUsedAt, expiresAt }) => ({
        id, client: stripInvisible(client).replace(/\s+/gu, ' ').trim().slice(0, 80) || 'Application', rights, lastUsedAt, expiresAt,
      }))
    },
  },
  {
    name: 'couper_connexion_mcp',
    title: 'Couper une connexion IA',
    description: 'Retire une seule autorisation de mon compte après confirmation.',
    module: 'platform',
    access: 'staff',
    readOnly: false,
    input: { type: 'object', properties: { id: { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER } }, required: ['id'] },
    async run({ id }, ctx) {
      const userId = account(ctx)
      if (!ctx.confirmed) throw new ActionError('forbidden', 'Confirmez cette déconnexion.')
      // Ne pas propager de détails de stockage dans les notifications et le journal du registre.
      const revoked = await revokeConnection(userId, id).catch(() => {
        throw new ActionError('failed', 'Impossible de vérifier la déconnexion. Actualisez vos accès.')
      })
      if (!revoked) throw new ActionError('not_found', 'Connexion introuvable ou déjà coupée.')
      return { summary: 'Connexion IA coupée.' }
    },
  },
]
