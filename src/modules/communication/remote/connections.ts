import { randomBytes } from 'node:crypto'
import { ActionError, allowed, type ActionContext } from '@/platform/actions'
import type { OAuthConnection } from '@/platform/oauth/connections'
import { hit } from '@/platform/security/rateLimit'
import { SITE } from '@/platform/site'
import { signCallback, SIGNING_OFF, type CallbackRead } from '@/platform/telegram/callback'
import type { Button, Inbound, RemoteDeps } from './core'

type Callback = Extract<CallbackRead, { ok: true }>
type Reply = (text: string, buttons?: Button[][]) => Promise<string>
const date = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Africa/Algiers', dateStyle: 'short', timeStyle: 'short' })
const label = (c: OAuthConnection) => `N° ${c.id} · ${c.client}\n${c.rights}\nDernière utilisation le ${date.format(new Date(c.lastUsedAt))} (Alger)`

function showConnections(all: OAuthConnection[], owner: number, reply: Reply, start = 0) {
  const rows = all.slice(start, start + 8)
  const text = [rows.length ? 'Mes connexions IA' : 'Aucune connexion IA enregistrée.', ...rows.map(label)]
  const buttons: Button[][] = []
  for (const c of rows) {
    const data = signCallback('a', `${owner}-${c.id}`)
    if (data) buttons.push([{ text: `Couper n° ${c.id} · ${c.client.slice(0, 26)}`, data }])
  }
  if (rows.length !== buttons.length) text.push(SIGNING_OFF)
  const next = start + rows.length
  if (next < all.length) {
    const data = signCallback('a', `${owner}-p${next}`)
    if (data) buttons.push([{ text: `Voir la suite (${next}/${all.length})`, data }])
  }
  text.push('Les anciennes connexions apparaissent à leur prochaine utilisation.')
  buttons.push([{ text: 'Gérer mes connexions', url: `${SITE}/admin#acces-mcp` }])
  buttons.push([{ text: 'Connecter une IA', url: `${SITE}/api/mcp/admin` }])
  return reply(text.join('\n\n'), buttons)
}

/** Uniquement dans la discussion privée, jamais via le lien de confirmation partagé entre administrateurs. */
export async function manageConnections(msg: Inbound, deps: RemoteDeps, ctx: ActionContext, reply: Reply, cb?: Callback) {
  const { principal } = ctx
  if (msg.channel !== 'telegram' || msg.inGroup || msg.chatId !== msg.sender.telegramId || principal.kind !== 'staff' || !allowed('staff', principal)) {
    return reply('Ouvrez la discussion Telegram privée liée à votre compte.')
  }
  const owner = principal.userId
  const list = () => deps.runAction('mes_connexions_mcp', {}, ctx) as Promise<OAuthConnection[]>
  try {
    if (!cb) return showConnections(await list(), owner, reply)
    const [uid, key, nonce] = cb.ref.split('-')
    if (uid !== String(owner)) return reply('Ce bouton appartient à un autre compte.')
    if (cb.op === 'a' && /^p\d+$/.test(key)) {
      const all = await list()
      const start = Number(key.slice(1))
      return showConnections(all, owner, reply, start < all.length ? start : 0)
    }
    const id = Number(key)
    if (!Number.isSafeInteger(id) || id < 1) return reply('Bouton invalide.')
    if (cb.op === 'a') {
      const c = (await list()).find((item) => item.id === id)
      if (!c) return reply('Connexion introuvable ou déjà coupée. Relancez /acces.')
      const ref = `${uid}-${key}-${randomBytes(6).toString('hex')}`
      const yes = signCallback('d', ref)
      const no = signCallback('n', ref)
      if (!yes || !no) return reply(SIGNING_OFF)
      return reply(`${label(c)}\n\nCouper cet accès ? Cette application devra se reconnecter. Vous avez 5 minutes pour confirmer.`,
        [[{ text: 'Confirmer la coupure', data: yes }, { text: 'Annuler', data: no }]])
    }
    if (!nonce || (cb.op !== 'n' && cb.op !== 'd')) return reply('Bouton invalide.')
    // Les deux choix partagent une seule clé. Une annulation invalide aussi le bouton de confirmation.
    if (await hit('remote-access', cb.ref, 1, 900)) return reply('Déjà utilisé. Relancez /acces.')
    if (cb.op === 'n') return reply('Connexion conservée.')
    await deps.runAction('couper_connexion_mcp', { id }, { ...ctx, confirmed: true })
    return reply(`Connexion n° ${id} coupée. Retrouvez vos autres connexions avec /acces.`)
  } catch (e) {
    return reply(e instanceof ActionError ? e.message : 'Impossible de vérifier vos accès. Relancez /acces ou ouvrez l’administration.')
  }
}
