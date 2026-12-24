import 'server-only'
import { ActionError } from '@/platform/actions'
import { createLocalReq, type Payload } from 'payload'
import type { ActionContext, ActionDef, Channel, Principal, StaffRole } from '@/platform/actions/types'
import { readImage } from '@/platform/ai/vision'
import { getControls } from '@/platform/controls/Controls'
import { MAX_CSV_BYTES, MAX_CSV_LABEL } from '@/platform/ops/csv'
import { SITE } from '@/platform/mail'
import { hit } from '@/platform/security/rateLimit'
import { cleanImage } from '@/platform/storage/images'
import { confirmRef, confirmUrl, isConnectionOp, pendingRef, readCallback, readConfirmRef, readPendingRef, signCallback, SIGNING_OFF, type CallbackOp, type CallbackRead } from '@/platform/telegram/callback'
import { closeConfirm, decidedConfirm, holdConfirm, takeConfirm } from '@/platform/confirmations/store'
import { inputSummary } from '@/platform/confirmations/summary'
import { MIRROR_LABEL, mirrorToOwner, notifyStaff } from '@/platform/telegram/notify'
import { clearPending, currentThread, record, type Thread } from '@/platform/threads/store'
import { bloc, noterUsages, pertinents, valides, type Savoir } from '@/platform/savoir/store'
import { OUT_OF_REACH, runAgent, type AgentOutcome } from './agent'
import { transcribe, transcriptionConfigured } from '@/platform/ai/transcribe'
import { chooseModel, monthSpentMicros, teamAiCall } from '@/platform/ai'
import { AIDE_EQUIPE, COMMAND_ACTIONS, failureText, fitInput, formatOutcome, isPublisher, parseRemote, photoIntent, resolveAction, textInput } from './parse'
import { corrigeDictee, villeEntendue } from '@/platform/referentiel/voix'
import { payloadSessions, type SessionStore } from './sessions'
import { commandeVoix, vocalTest, voteVoix } from './voix'
import { understand } from './understand'
import { visitor } from './visitor'
import { manageConnections } from './connections'

/**
 * Cœur commun de la télécommande DALIL (Telegram, WhatsApp). Canal-agnostique : l’adaptateur fournit le message
 * entrant et la façon de répondre ; le registre (injecté par la route, jamais importé ici) fournit les actions.
 * Aucune logique métier : identification du compte, compréhension, appel d’une action, réponse.
 */
export type RemoteDeps = {
  actionsFor: (p: Principal) => ActionDef[]
  runAction: (name: string, input: unknown, ctx: ActionContext) => Promise<unknown>
  newActionId: () => string
  /** État des parcours visiteurs ; défaut : collection `bot-sessions` (tests : stockage en mémoire). */
  sessions?: SessionStore
}
/** Bouton : `data` (rappel) ou `url` (lien) ; `short` = libellé court (WhatsApp, 20 caractères). */
export type Button = { text: string; data?: string; url?: string; short?: string }
export type Transport = { send: (text: string, buttons?: Button[][]) => Promise<void> }
export type Attachment = { load: () => Promise<{ bytes: Uint8Array; mime: string } | null>; name?: string }
export type RemoteChannel = Extract<Channel, 'telegram' | 'whatsapp'>
export type Inbound = {
  channel: RemoteChannel
  /** Conversation (identifiant de chat Telegram ou numéro WhatsApp). */
  chatId: string
  sender: { telegramId?: string; phone?: string }
  text?: string
  voice?: Attachment
  photo?: Attachment
  document?: Attachment
  /** Clic sur un bouton : donnée signée. */
  callback?: string
  /** Groupe de discussion public : lecture seule, quel que soit l’expéditeur. */
  inGroup?: boolean
  botName?: string
  /** Langue de l’appareil (Telegram language_code), pour le bot visiteur. */
  lang?: string
}

export type UserRow = { id: number; name?: string | null; role?: string | null }
const STAFF: readonly StaffRole[] = ['patron', 'admin', 'editor', 'conseiller']
const LABEL: Partial<Record<Channel, string>> = { telegram: 'Telegram', whatsapp: 'WhatsApp', admin: 'l’admin (lien signé)' }
/** Seuls les refus métier sont montrés ; une erreur technique (SQL…) n’est jamais renvoyée au correspondant. */
const errText = (e: unknown) => {
  if (e instanceof ActionError) return e.message.slice(0, 300)
  console.error('[canal] erreur', e)
  return 'Action non effectuée. L’équipe est prévenue.'
}

/** Actions d’administration qui écrivent : jamais lancées directement depuis un canal, seulement après un clic signé. */
const needsClick = (a: ActionDef) => a.access === 'admin' && !a.readOnly
// Table des confirmations signées (CONFIRM, confirmRef, readConfirmRef) : socle `@/platform/telegram/callback`, partagée avec `pros`.
export { confirmRef, readConfirmRef }

/** Compte équipe relié à cet expéditeur (« Identifiant Telegram » ou « Numéro WhatsApp » dans /admin). */
export async function identify(payload: Payload, sender: Inbound['sender']): Promise<{ principal: Principal; user: UserRow | null }> {
  const where = sender.telegramId ? { telegramId: { equals: sender.telegramId } } : sender.phone ? { whatsappPhone: { equals: sender.phone } } : null
  if (!where) return { principal: { kind: 'public' }, user: null }
  // `whatsappPhone` : champ ajouté à Users par le lot C1 (cast tant que payload-types ne le connaît pas).
  const r = await payload.find({ collection: 'users', where: where as never, limit: 1, depth: 0, overrideAccess: true })
  const u = r.docs[0] as unknown as UserRow | undefined
  if (!u || !(STAFF as readonly string[]).includes(String(u.role))) return { principal: { kind: 'public' }, user: null }
  return { principal: { kind: 'staff', userId: u.id, role: u.role as StaffRole, name: u.name || `Compte ${u.id}` }, user: u }
}

/** Le canal est-il coupé (Commandes : tout couper, ou Telegram désactivé) ? */
async function channelOff(payload: Payload, channel: RemoteChannel) {
  const c = await getControls(payload).catch(() => null)
  if (!c) return false
  return c.killSwitch === 'cut' || (channel === 'telegram' && c.telegramEnabled === false)
}

export const RETRY_TEXT = 'Erreur, réessayez.'

/**
 * Point d’entrée des canaux. Une panne imprévue (base, réseau…) répond « Erreur, réessayez. » à l’expéditeur
 * puis remonte l’erreur : la route l’enregistre et libère sa clé d’anti-doublon pour qu’un nouvel envoi passe.
 */
export async function handleInbound(payload: Payload, msg: Inbound, deps: RemoteDeps, out: Transport): Promise<string | null> {
  try {
    return await inbound(payload, msg, deps, out)
  } catch (e) {
    await out.send(RETRY_TEXT).catch(() => {})
    throw e
  }
}

async function inbound(payload: Payload, msg: Inbound, deps: RemoteDeps, out: Transport): Promise<string | null> {
  if (await channelOff(payload, msg.channel)) return null
  const who = msg.inGroup ? { principal: { kind: 'public' } as Principal, user: null } : await identify(payload, msg.sender)
  // Visiteur (et tout message de groupe) : distributeur fermé, sans IA (remote/visitor.ts).
  if (who.principal.kind === 'public') return visitor(payload, msg, deps, out)
  const principal = who.principal
  const { user } = who
  // WhatsApp : tout l’échange est recopié dans la conversation Telegram du compte (continuité sur tous ses appareils).
  if (msg.channel === 'whatsapp' && principal.kind === 'staff') {
    const copies: MirrorMessage[] = [{ text: `${MIRROR_LABEL.whatsapp} · Vous : ${incomingLabel(msg)}` }]
    const tee: Transport = { send: async (t, b) => { await out.send(t, b); copies.push({ text: t, buttons: b }) } }
    try {
      return await staffInbound(payload, msg, deps, tee, principal, user)
    } finally {
      await mirrorToOwner(payload, principal.userId, copies)
    }
  }
  return staffInbound(payload, msg, deps, out, principal, user)
}

type MirrorMessage = { text: string; buttons?: Button[][] }
/** Message reçu, en clair pour le miroir : texte, vocal, photo, fichier ou clic. */
const incomingLabel = (msg: Inbound) => (msg.text?.trim() ? msg.text.trim().slice(0, 2000) : msg.voice ? '🎤 message vocal' : msg.photo ? '📷 photo' : msg.document ? '📎 fichier' : msg.callback ? '👆 clic sur un bouton' : '—')

/** Message d’un compte de l’équipe (Telegram, WhatsApp) : commandes, agent, boutons signés. */
async function staffInbound(payload: Payload, msg: Inbound, deps: RemoteDeps, out: Transport, principal: Exclude<Principal, { kind: 'public' }>, user: UserRow | null): Promise<string | null> {
  const reply = async (text: string, buttons?: Button[][]) => { await out.send(text, buttons); return text }
  const ctx = (actionId = deps.newActionId()): ActionContext => ({ principal, channel: msg.channel, actionId, lang: 'fr' })
  const actions = () => deps.actionsFor(principal)

  /** Exécute une action ; une écriture répond avec le résumé et les boutons signés. */
  const run = async (a: ActionDef, input: Record<string, unknown>) => {
    if (needsClick(a)) {
      if (principal.kind !== 'staff' || !isPublisher(principal)) return reply('Réservé aux comptes patron et admin.')
      const ask = await askOrHold(payload, principal, a, input)
      return reply(ask.text, ask.buttons)
    }
    const c = ctx()
    try {
      const result = await deps.runAction(a.name, input, c)
      const failure = failureText(result)
      if (failure) return reply(failure)
      if (a.readOnly) return reply(formatOutcome(result))
      const ref = docRef(result) ?? c.actionId
      const link = docRef(result) && isPublisher(principal) ? confirmUrl('p', ref) : null
      return reply(`Brouillon : ${a.title}\n${formatOutcome(result)}${link ? `\nAutre appareil : ${link}` : ''}`, docRef(result) ? draftButtons(ref, principal) : undefined)
    } catch (e) {
      return reply(`Refusé : ${errText(e)}`)
    }
  }

  const voix = () => ({ sessions: deps.sessions ?? payloadSessions(payload), channel: msg.channel, chatId: msg.chatId, send: reply })
  if (msg.callback) {
    const vote = readCallback(msg.callback)
    if (vote.ok && isConnectionOp(vote.op)) return manageConnections(msg, deps, ctx(), reply, vote)
    if (vote.ok && vote.op === 'v') return voteVoix(voix(), vote.ref)
    return onClick(payload, msg, principal, user, deps, ctx, reply)
  }

  // Vocal → texte, puis traitement comme un message écrit.
  let text = msg.text?.trim() ?? ''
  if (msg.voice) {
    if (!transcriptionConfigured()) return reply('Vocal non disponible, écrivez votre message.')
    const essai = await vocalTest(voix(), msg.voice)
    if (essai !== null) return essai
    const audio = await msg.voice.load()
    const heard = audio ? await transcribe(audio.bytes, audio.mime) : null
    if (!heard) return reply('Vocal non compris, écrivez votre message.')
    // « à Saïda, non, à Sétif » : seule la correction reste ; la ville est redite à part pour être vérifiée d’un coup d’œil.
    text = corrigeDictee(heard).texte
    const ville = villeEntendue(text)
    if (principal.kind === 'staff') await out.send(`Compris : « ${text.slice(0, 500)} »${ville ? `\nVille : ${ville.nom}` : ''}`)
  }

  if (msg.photo) {
    if (principal.kind !== 'staff' || photoIntent(text) === 'fiche') return photoDraft(payload, msg, principal, text, actions(), run, reply)
    // Capture d’écran avec une consigne : l’orchestrateur reçoit la consigne et le texte lu sur l’image.
    const seen = await readPhoto(msg)
    const done = await agentTurn(payload, msg.channel, principal, `${text}\n\nImage jointe. ${seen ? `On y lit :\n${seen}` : 'Image illisible : demande ce qu’elle montre.'}`, actions(), deps, ctx, reply)
    return done ?? reply('IA indisponible : décrivez la fiche en texte (nom, ville).')
  }

  const cmd = parseRemote(text, msg.botName)
  // Compte équipe.
  switch (cmd.kind) {
    case 'start':
    case 'aide': return reply(`Salam ${principal.name}.\n${AIDE_EQUIPE}`)
    case 'acces': return manageConnections(msg, deps, ctx(), reply)
    case 'erreur': return reply(cmd.message)
    case 'voix': return commandeVoix(voix(), cmd.args)
    case 'action': {
      const a = resolveAction(actions(), COMMAND_ACTIONS[cmd.cmd])
      if (!a) return reply(`Action « ${cmd.cmd} » indisponible pour votre compte.`)
      if (cmd.cmd === 'csv') {
        const f = msg.document ? await msg.document.load() : null
        if (!f) return reply('Joignez le fichier CSV au message /csv.')
        if (f.bytes.length > MAX_CSV_BYTES) return reply(`Fichier trop lourd (${MAX_CSV_LABEL} maximum).`)
        const depuis = /\bdepuis\s+(\d+)/i.exec(cmd.args)
        const input = fitInput(a, { collection: 'places', csv: new TextDecoder().decode(f.bytes), confirmer: /\bconfirm/i.test(cmd.args), depuis: depuis ? Number(depuis[1]) : undefined })
        return reply(await csvImport(deps, a, input, ctx))
      }
      return run(a, textInput(a, cmd.args))
    }
    case 'publier': {
      if (!isPublisher(principal)) return reply('Publication réservée aux comptes patron et admin.')
      const data = signCallback('p', cmd.ref)
      return data ? reply(`Publier ${cmd.ref} ? Confirmez par le bouton.`, [[{ text: 'Publier', data }]]) : reply(SIGNING_OFF)
    }
    case 'rejeter':
    case 'corriger': {
      const a = resolveAction(actions(), COMMAND_ACTIONS[cmd.kind])
      if (!a) return reply(`Action « ${cmd.kind} » indisponible pour votre compte.`)
      if (cmd.kind === 'rejeter') return run(a, fitInput(a, { ...refInput(cmd.ref), motif: cmd.motif }))
      const ref = refInput(cmd.ref)
      if (!ref.collection) return reply('Référence attendue au format collection-numéro, par exemple places-12.')
      const choice = await understand(`Fiche ${ref.collection} n° ${ref.id}. Correction demandée : ${cmd.text}. Remplis « champs » avec les seuls champs à corriger.`, [a])
      if (!choice || choice.action !== a.name) return reply(`Correction non comprise. Corrigez dans /admin : ${SITE}/admin/collections/${ref.collection}/${ref.id}`)
      return run(a, { ...choice.input, collection: ref.collection, id: ref.id })
    }
    case 'defi': return defi(payload, msg, principal, user, cmd.wilaya, cmd.theme, actions(), run, reply)
    case 'reponse': {
      const a = resolveAction(actions(), COMMAND_ACTIONS.reponse)
      if (!a) return reply('Action « reponse » indisponible pour votre compte.')
      return run(a, { id: cmd.id, emailSignaleur: cmd.email })
    }
    case 'signalement':
    case 'texte': {
      const hint = cmd.kind === 'signalement' ? 'Signalement d’erreur reçu, à traiter avec traiter_signalement (message transféré tel quel) :\n' : ''
      const done = await agentTurn(payload, msg.channel, principal, `${hint}${cmd.text}`, actions(), deps, ctx, reply)
      if (done !== null) return done
      if (cmd.kind === 'signalement') {
        // IA indisponible : l’action repère seule numéros, sites et emails dans le texte.
        const a = resolveAction(actions(), COMMAND_ACTIONS.signalement)
        return a ? run(a, { texte: cmd.text }) : reply('Action « signalement » indisponible pour votre compte.')
      }
      // Repli : une seule action choisie par l’IA (ancien mode). L’IA ne voit jamais les actions d’administration qui écrivent.
      const choice = await understand(cmd.text, actions().filter((x) => !needsClick(x) && !OUT_OF_REACH.has(x.name)))
      if (!choice) return reply('IA indisponible : utilisez les commandes. Tapez /aide.')
      if (choice.action === null) return reply(choice.reply)
      const a = actions().find((x) => x.name === choice.action)!
      return run(a, choice.input)
    }
  }
}

/** Libellé du bouton d’une confirmation humaine. */
const confirmLabel = (name: string) => (name === 'envoyer_reponse_signalement' ? 'Envoyer la réponse' : name === 'publier_fiche' ? 'Publier' : 'Confirmer')

/**
 * Confirmation humaine d’une action d’administration : bouton signé (Telegram, WhatsApp) ET lien signé (tout appareil,
 * toute IA). Publier une fiche passe par le bouton « p » (garde « fiche modifiée depuis »).
 */
export function askConfirm(a: Pick<ActionDef, 'name' | 'title'>, input: Record<string, unknown>, held?: { id: number; detail: string }): { text: string; buttons?: Button[][]; link: string | null; ref: string | null } {
  if (a.name === 'valider_savoir_faire') return askSavoir(a.title, input)
  const publish = a.name === 'publier_fiche' && typeof input.collection === 'string' && Number.isInteger(input.id)
  const op: CallbackOp = publish ? 'p' : 'x'
  const ref = publish ? `${input.collection}-${input.id}` : (confirmRef(a.name, input) ?? (held ? pendingRef(held.id) : null))
  const data = ref ? signCallback(op, ref) : null
  const link = ref ? confirmUrl(op, ref) : null
  const what = held?.detail ? `${a.title} — ${held.detail}` : a.title
  if (data) return { text: `À confirmer : ${what}.${link ? `\nAutre appareil : ${link}` : ''}`, buttons: [[{ text: confirmLabel(a.name), data }]], link, ref }
  return { text: ref ? SIGNING_OFF : `« ${a.title} » se fait dans /admin : ${SITE}/admin`, link: null, ref }
}

/**
 * Confirmation de toute action d’administration (7 déc. 2026) : référence courte quand l’entrée s’y prête, sinon
 * demande gardée dans `confirmations` (email, texte, plusieurs champs), bouton « p-<numéro> ».
 */
export async function askOrHold(payload: Payload, principal: Extract<Principal, { kind: 'staff' }>, a: Pick<ActionDef, 'name' | 'title'>, input: Record<string, unknown>) {
  const short = a.name === 'valider_savoir_faire' || (a.name === 'publier_fiche' && typeof input.collection === 'string' && Number.isInteger(input.id)) || confirmRef(a.name, input)
  if (short) return askConfirm(a, input)
  const detail = inputSummary(input)
  try {
    const id = await holdConfirm(payload, { action: a.name, input, titre: `${a.title}${detail ? ` — ${detail}` : ''}`, userId: principal.userId })
    return askConfirm(a, input, { id, detail })
  } catch {
    return askConfirm(a, input)
  }
}

/**
 * Savoir-faire proposé par l’agent : « Souhaites-tu que je mette ça en place ? » avec [Oui] [Non] signés
 * (valider_savoir_faire / refuser_savoir_faire) et le lien signé pour tout autre appareil.
 */
export function askSavoir(titre: string, input: Record<string, unknown>): { text: string; buttons?: Button[][]; link: string | null; ref: string | null } {
  const ref = confirmRef('valider_savoir_faire', input)
  const no = confirmRef('refuser_savoir_faire', input)
  const yes = ref ? signCallback('x', ref) : null
  const nope = no ? signCallback('x', no) : null
  const link = ref ? confirmUrl('x', ref) : null
  if (!yes) return { text: ref ? SIGNING_OFF : `Savoir-faire à valider dans /admin : ${SITE}/admin/collections/savoir-faire`, link: null, ref }
  const row: Button[] = [{ text: '✅ Oui, mets-le en place', data: yes }]
  if (nope) row.push({ text: 'Non', data: nope })
  return { text: `Souhaites-tu que je mette ça en place ?\n« ${titre} » (n° ${String(input.id)})${link ? `\nAutre appareil : ${link}` : ''}`, buttons: [row], link, ref }
}

/** Savoir-faire validés utiles pour ce message (jamais bloquant : liste vide en cas d’erreur). */
async function savoirFor(payload: Payload, text: string): Promise<Savoir[]> {
  try {
    return pertinents(await valides(payload), text)
  } catch (e) {
    console.error('[agent] savoir-faire illisibles', e)
    return []
  }
}

/** Modèle du tour : Haiku pour le courant, modèle fort pour le complexe ; Haiku seul au plafond mensuel. */
async function modelFor(text: string): Promise<string> {
  const spent = await monthSpentMicros().catch(() => Number.MAX_SAFE_INTEGER)
  return chooseModel(text, spent).model
}

/**
 * Tour de l’orchestrateur unique pour un compte de l’équipe, quel que soit la porte (Telegram, WhatsApp, /admin, MCP).
 * Le fil de travail du COMPTE (pas du chat) donne la mémoire : une conversation commencée sur Telegram continue dans
 * /admin ou dans une IA (MCP), et l’inverse. Null si l’IA est indisponible (repli sur l’ancien mode).
 */
async function agentTurn(payload: Payload, channel: Channel, principal: Extract<Principal, { kind: 'staff' }>, text: string, actions: ActionDef[], deps: RemoteDeps, ctx: () => ActionContext, reply: Reply): Promise<string | null> {
  // Portes web (/admin, MCP) : l’échange est recopié dans la conversation Telegram du compte. WhatsApp : recopié par staffInbound.
  if (channel !== 'admin' && channel !== 'mcp') return turn(payload, channel, principal, text, actions, deps, ctx, reply)
  const copies: MirrorMessage[] = [{ text: `${MIRROR_LABEL[channel]} · Vous : ${text.slice(0, 2000)}` }]
  const tee: Reply = async (t, b) => { copies.push({ text: t, buttons: b }); return reply(t, b) }
  const done = await turn(payload, channel, principal, text, actions, deps, ctx, tee)
  if (done !== null) await mirrorToOwner(payload, principal.userId, copies)
  return done
}

async function turn(payload: Payload, channel: Channel, principal: Extract<Principal, { kind: 'staff' }>, text: string, actions: ActionDef[], deps: RemoteDeps, ctx: () => ActionContext, reply: Reply): Promise<string | null> {
  let thread: Thread | null = await currentThread(payload, principal.userId, channel, text.slice(0, 80)).catch(() => null)
  if (thread) thread = await record(payload, thread, { channel, title: text.slice(0, 80), memo: { role: 'user', text, channel }, step: { kind: 'message', channel, text } }).catch(() => thread)
  const seen: unknown[] = []
  const savoir = await savoirFor(payload, text)
  const model = await modelFor(text)
  // Pause de l’IA (Commandes, arrêt général « stop ») : l’orchestrateur lit seulement.
  const paused = (await getControls(payload).catch(() => null))?.killSwitch === 'stop'
  const tools = paused ? actions.filter((a) => a.readOnly) : actions
  const outcome = await runAgent(`${paused ? '[IA en pause : lecture seule ; dis-le si une écriture est demandée.]\n' : ''}${text.replace(/^\/fort\s*/i, '')}`, tools, (thread?.memory ?? []).slice(0, -1), {
    call: (system, user) => teamAiCall(system, user, 800, { model, timeoutMs: 8000, feature: 'agent' }),
    run: async (name, input) => {
      const r = await deps.runAction(name, input, ctx())
      if (!failureText(r)) seen.push(r)
      return r
    },
  }, { savoir: savoir.map((s) => ({ id: s.id, texte: bloc(s) })) })
  if (!outcome) return null
  if (outcome.applied.length) await noterUsages(payload, outcome.applied, savoir).catch((e) => console.error('[agent] usage savoir-faire non noté', e))
  return deliver(payload, channel, principal, outcome, thread, reply, linkButtons(seen))
}

/** Message d’une porte web (/admin, MCP) : texte et boutons-liens (une donnée signée devient un lien /api/confirmer). */
export type WebMessage = { text: string; links: { text: string; href: string; confirm?: string }[] }

/** Bouton de canal → lien web. Un bouton signé « Corriger » n’a pas de sens hors Telegram : il est omis. */
export function webLinks(buttons: Button[][] | undefined, site = ''): WebMessage['links'] {
  const out: WebMessage['links'] = []
  for (const b of (buttons ?? []).flat()) {
    if (b.url) out.push({ text: b.text, href: b.url })
    else if (b.data && !b.data.startsWith('c.')) out.push({ text: b.text, href: `${site}/api/confirmer?d=${encodeURIComponent(b.data)}`, confirm: b.data })
  }
  return out
}

/**
 * Conversation depuis une porte web (barre de /admin, action MCP `parler_a_dalil`) : même orchestrateur, même fil
 * de travail, mêmes savoir-faire que Telegram. L’IA prépare (brouillons forcés : `agent: true`) ; publier, envoyer,
 * payer restent des liens signés à confirmer par Rad ou Saïd. Null si l’IA est indisponible.
 */
export async function converse(payload: Payload, principal: Extract<Principal, { kind: 'staff' }>, text: string, channel: Extract<Channel, 'admin' | 'mcp'>, deps: RemoteDeps, site = ''): Promise<WebMessage[] | null> {
  const messages: WebMessage[] = []
  if ((await getControls(payload).catch(() => null))?.killSwitch === 'cut') return [{ text: 'Tout est coupé (Commandes › Arrêt général) : l’IA ne répond pas.', links: [] }]
  const reply: Reply = async (t, buttons) => {
    messages.push({ text: t, links: webLinks(buttons, site) })
    return t
  }
  const ctx = (): ActionContext => ({ principal, channel, actionId: deps.newActionId(), lang: 'fr', agent: true })
  const actions = deps.actionsFor(principal).filter((a) => a.name !== 'parler_a_dalil')
  const done = await agentTurn(payload, channel, principal, text.slice(0, 6000), actions, deps, ctx, reply)
  return done === null ? null : messages
}

type Found = { titre?: unknown; url?: unknown; itineraire?: unknown; type?: unknown }
/** Boutons de liens sous la réponse : fiche + itinéraire pour 3 lieux au plus, puis « Tous les résultats ». */
export function linkButtons(results: unknown[]): Button[][] {
  const rows: Button[][] = []
  const done = new Set<string>()
  let all: string | null = null
  const add = (f: Found) => {
    if (rows.length >= 3 || typeof f.url !== 'string' || done.has(f.url) || f.type === 'categorie' || f.type === 'rubrique') return
    done.add(f.url)
    const name = typeof f.titre === 'string' ? f.titre : 'Fiche'
    const row: Button[] = [{ text: `📍 ${name.length > 30 ? `${name.slice(0, 29)}…` : name}`, url: f.url }]
    if (typeof f.itineraire === 'string') row.push({ text: '🧭 Itinéraire', url: f.itineraire })
    rows.push(row)
  }
  // Une fiche consultée : ses seuls boutons (pas les autres résultats de la recherche qui y a mené).
  const fiches = results.map((r) => (r as { fiche?: Found } | null)?.fiche).filter((f): f is Found => !!f)
  if (fiches.length) {
    for (const f of fiches.reverse()) add(f)
    return rows
  }
  for (const r of [...results].reverse()) {
    const o = r as { resultats?: Found[]; page_conseillee?: unknown } | null
    for (const f of o?.resultats ?? []) add(f)
    if (!all && typeof o?.page_conseillee === 'string') all = o.page_conseillee
  }
  if (all) rows.push([{ text: '🔎 Tous les résultats', url: all }])
  return rows
}

async function deliver(payload: Payload, channel: Channel, principal: Extract<Principal, { kind: 'staff' }>, outcome: AgentOutcome, thread: Thread | null, reply: Reply, links: Button[][] = []): Promise<string> {
  let last = await reply(outcome.text, links.length ? links : undefined)
  const pending: { label: string; link: string; ref: string }[] = []
  for (const ref of outcome.drafts) {
    const link = isPublisher(principal) ? confirmUrl('p', ref) : null
    if (link) pending.push({ label: `Publier ${ref}`, link, ref })
    last = await reply(`Brouillon à relire.${link ? `\nAutre appareil : ${link}` : ''}`, draftButtons(ref, principal))
  }
  for (const r of outcome.results) {
    const proposal = (r as { reponseProposee?: unknown; signalement?: unknown } | null)?.reponseProposee
    if (typeof proposal === 'string') last = await reply(`Réponse proposée (à envoyer après publication de la correction) :\n\n${proposal}`)
  }
  for (const c of outcome.confirms) {
    if (!isPublisher(principal)) {
      last = await reply(`« ${c.title} » : réservé aux comptes patron et admin.`)
      continue
    }
    const ask = await askOrHold(payload, principal, c, c.input)
    if (ask.link && ask.ref) pending.push({ label: c.title, link: ask.link, ref: ask.ref })
    last = await reply(ask.text, ask.buttons)
  }
  if (thread) await record(payload, thread, { channel, memo: { role: 'assistant', text: outcome.text, channel }, step: { kind: 'reponse', channel, text: outcome.text }, pending }).catch(() => null)
  return last
}

/** Suite d’une publication issue d’un signalement : réponse proposée, puis envoi (bouton + lien) ou adresse à fournir. */
export function reportFollowUp(result: unknown): { text: string; buttons?: Button[][] } | null {
  const s = (result as { signalement?: { id?: unknown; email?: unknown; reponse?: unknown; lienEnvoyer?: unknown } } | null)?.signalement
  if (!s || !Number.isInteger(s.id) || typeof s.reponse !== 'string') return null
  const id = s.id as number
  if (typeof s.email !== 'string' || !s.email) return { text: `Réponse proposée (signalement n° ${id}) :\n\n${s.reponse}\n\nAdresse du signaleur manquante. Envoyez : /reponse ${id} nom@exemple.com\nOu copiez la réponse et envoyez-la vous-même.` }
  const ref = confirmRef('envoyer_reponse_signalement', { id })
  const data = ref ? signCallback('x', ref) : null
  const link = typeof s.lienEnvoyer === 'string' ? s.lienEnvoyer : null
  return {
    text: `Réponse proposée à ${s.email} (signalement n° ${id}) :\n\n${s.reponse}\n\nCopiez-la et envoyez-la vous-même, ou cliquez « Envoyer la réponse » (envoi unique depuis salam@mydalil.com).${link ? `\nLien : ${link}` : ''}`,
    buttons: data ? [[{ text: 'Envoyer la réponse', data }]] : undefined,
  }
}

type CsvLot = { mode?: string; lignes?: number; lot?: { debut: number; fin: number; taille?: number }; suite?: number | null; aCreer?: unknown[]; doublons?: unknown[]; erreurs?: unknown[]; crees?: unknown[]; echecs?: unknown[] }
/** Lots enchaînés au plus par une commande /csv confirmée (150 lignes par lot) ; au-delà, reprise par « /csv confirmer depuis N ». */
export const CSV_MAX_LOTS = 15

/**
 * Import CSV depuis un canal. Simulation : un seul lot, avec le nombre total de lignes et de lots.
 * Confirmé : les lots s’enchaînent (`depuis = suite`) jusqu’à la fin du fichier ou CSV_MAX_LOTS, puis un rapport cumulé.
 */
export async function csvImport(deps: RemoteDeps, a: ActionDef, input: Record<string, unknown>, ctx: () => ActionContext): Promise<string> {
  const n = (v?: unknown[]) => v?.length ?? 0
  const sum = { lots: 0, aCreer: 0, crees: 0, doublons: 0, erreurs: 0, echecs: 0 }
  let first: CsvLot | null = null
  let last: CsvLot | null = null
  let depuis = typeof input.depuis === 'number' ? input.depuis : 0
  try {
    for (;;) {
      const r = (await deps.runAction(a.name, depuis ? { ...input, depuis } : input, ctx())) as CsvLot
      const failure = failureText(r)
      if (failure) throw new ActionError('failed', failure)
      first ??= r
      last = r
      sum.lots++
      sum.aCreer += n(r.aCreer)
      sum.crees += n(r.crees)
      sum.doublons += n(r.doublons)
      sum.erreurs += n(r.erreurs)
      sum.echecs += n(r.echecs)
      if (r.mode !== 'confirme' || r.suite == null || sum.lots >= CSV_MAX_LOTS) break
      depuis = r.suite
    }
  } catch (e) {
    if (!last) return `Refusé : ${errText(e)}`
    return `${csvReport(first!, last, sum)}\n\nInterrompu : ${errText(e)}\nReprendre : /csv confirmer depuis ${depuis} (même fichier).`
  }
  return csvReport(first!, last!, sum)
}

function csvReport(first: CsvLot, last: CsvLot, s: { lots: number; aCreer: number; crees: number; doublons: number; erreurs: number; echecs: number }): string {
  const total = last.lignes ?? 0
  const debut = (first.lot?.debut ?? 0) + 1
  const fin = last.lot?.fin ?? total
  const taille = last.lot?.taille || 150
  if (last.mode !== 'confirme') {
    const lots = Math.max(1, Math.ceil(total / taille))
    return [
      `Simulation, rien n’est écrit. Lignes ${debut} à ${fin} sur ${total} (lot 1 sur ${lots}).`,
      `À créer : ${s.aCreer} · Doublons : ${s.doublons} · Erreurs : ${s.erreurs}`,
      `Pour créer les brouillons (${lots} lot${lots > 1 ? 's' : ''}) : renvoyez le fichier avec « /csv confirmer ».`,
    ].join('\n')
  }
  const lines = [
    `Import en brouillon : lignes ${debut} à ${fin} sur ${total} (${s.lots} lot${s.lots > 1 ? 's' : ''}).`,
    `Créées : ${s.crees} · Doublons : ${s.doublons} · Erreurs : ${s.erreurs} · Échecs : ${s.echecs}`,
    'Rien n’est publié : relisez les brouillons dans /admin.',
  ]
  if (last.suite != null) lines.push(`Arrêt après ${s.lots} lots. Reprendre : /csv confirmer depuis ${last.suite} (même fichier).`)
  return lines.join('\n')
}

/** Référence d’un bouton ou d’une commande : numéro de document ou identifiant d’action. */
export function refInput(ref: string): Record<string, unknown> {
  const m = /^([a-z]+)-(\d+)$/.exec(ref)
  if (m) return { collection: m[1], id: Number(m[2]) }
  return /^\d+$/.test(ref) ? { id: Number(ref) } : { actionId: ref }
}

/** Référence « collection-numéro » d’un document créé ou modifié (ex. places-12), lue dans le résultat de l’action. */
export function docRef(result: unknown): string | null {
  const r = result as { collection?: unknown; id?: unknown } | null
  return r && typeof r.collection === 'string' && /^[a-z]+$/.test(r.collection) && Number.isInteger(r.id) ? `${r.collection}-${r.id}` : null
}

function draftButtons(actionId: string, principal: Principal): Button[][] | undefined {
  const row = (['p', 'c', 'r'] as CallbackOp[])
    .filter((op) => op !== 'p' || isPublisher(principal))
    .map((op) => ({ op, data: signCallback(op, actionId) }))
    .filter((b): b is { op: CallbackOp; data: string } => Boolean(b.data))
    .map((b) => ({ text: b.op === 'p' ? 'Publier' : b.op === 'c' ? 'Corriger' : 'Rejeter', data: b.data }))
  return row.length ? [row] : undefined
}

type Reply = (text: string, buttons?: Button[][]) => Promise<string>

async function onClick(payload: Payload, msg: Inbound, principal: Principal, user: UserRow | null, deps: RemoteDeps, _ctx: (id?: string) => ActionContext, reply: Reply) {
  const cb = readCallback(msg.callback)
  if (!cb.ok) return reply(cb.reason === 'expire' ? 'Bouton expiré.' : 'Bouton invalide.')
  if (principal.kind !== 'staff' || !user) return reply('Réservé à l’équipe DALIL.')
  if (cb.op === 'c') return reply(`Envoyez la correction :\n/corriger ${cb.ref} votre correction`)
  const res = await applySigned(payload, cb, principal, user, deps, msg.channel)
  let last = await reply(res.text, res.buttons)
  for (const f of res.followUps ?? []) last = await reply(f.text, f.buttons)
  return last
}

export type SignedResult = { ok: boolean; text: string; buttons?: Button[][]; followUps?: { text: string; buttons?: Button[][] }[] }

/**
 * Exécute une donnée signée valide (bouton Telegram ou WhatsApp, ou lien /api/confirmer ouvert depuis n’importe quel
 * client) au nom d’un compte de l’équipe : rôle vérifié, fiche inchangée depuis l’émission, usage unique (anti-rejeu
 * 7 jours), puis l’action du registre avec `confirmed: true`. Même chemin pour tous les canaux.
 */
export async function applySigned(payload: Payload, cb: Extract<CallbackRead, { ok: true }>, principal: Extract<Principal, { kind: 'staff' }>, user: UserRow, deps: RemoteDeps, channel: Channel): Promise<SignedResult> {
  const ctx = (): ActionContext => ({ principal, channel, actionId: deps.newActionId(), lang: 'fr', confirmed: true })
  if ((cb.op === 'p' || cb.op === 't' || cb.op === 'x') && !isPublisher(principal)) return { ok: false, text: 'Réservé aux comptes patron et admin.' }
  if (cb.op === 'v') return { ok: false, text: 'Vote possible dans la conversation du bot seulement.' }
  if (isConnectionOp(cb.op)) return { ok: false, text: 'Utilisez /acces dans votre discussion privée Telegram.' }
  if (cb.op === 'c') return { ok: false, text: `Correction : /corriger ${cb.ref} votre correction` }
  // Publier : la fiche ne doit pas avoir changé depuis l’émission du bouton.
  const confirmed = cb.op === 'x' ? readConfirmRef(cb.ref) : null
  // Test de newsletter : les adresses vivent sur la newsletter ; refusé si elle a changé depuis le bouton.
  const target = cb.op === 'p' ? refInput(cb.ref) : confirmed?.name === 'publier_fiche' ? confirmed.input : confirmed?.name === 'tester_newsletter' ? { collection: 'campaigns', id: confirmed.input.id } : null
  if (target && typeof target.collection === 'string' && Number.isInteger(target.id)) {
    const changed = await changedSince(payload, target.collection, target.id as number, cb.at)
    if (changed === 'absent') return { ok: false, text: 'Fiche introuvable.' }
    if (changed) return { ok: false, text: 'Fiche modifiée depuis : rouvrez-la.' }
  }
  // Usage unique : la signature est consommée au premier clic valide (anti-rejeu, 7 jours).
  if ((await hit('remote-click', cb.sig, 1, 7 * 24 * 3600 + 300).catch(() => 1)) > 0) return { ok: false, text: 'Déjà utilisé.' }
  const done = async (r: SignedResult) => {
    if (r.ok) await clearPending(payload, cb.ref).catch(() => null)
    return r
  }
  if (cb.op === 't') {
    // Défi wilaya : la publication passe par la garde du canal (Saïd seul) et son envoi existant.
    try {
      const req = await createLocalReq({ user: { ...user, collection: 'users' } as never, context: { channel } }, payload)
      await payload.update({ collection: 'telegram-posts', id: Number(cb.ref), data: { status: 'scheduled' } as never, req, overrideAccess: false, depth: 0 })
      return done({ ok: true, text: `Publication #${cb.ref} programmée : envoi sur le canal en cours.` })
    } catch (e) {
      return { ok: false, text: `Refusé : ${errText(e)}` }
    }
  }
  const actions = deps.actionsFor(principal)
  const heldId = cb.op === 'x' ? readPendingRef(cb.ref) : null
  if (heldId) {
    const held = await takeConfirm(payload, heldId)
    const def = held ? actions.find((x) => x.name === held.action) : undefined
    if (!held || !def) {
      // Décision à deux (18 déc. 2026) : dire qui a déjà tranché et quand.
      const already = await decidedConfirm(payload, heldId).catch(() => null)
      return { ok: false, text: already ? `Déjà décidé. ${already}` : 'Demande expirée ou déjà traitée.' }
    }
    const stamp = `${principal.name} a confirmé le ${new Date().toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Algiers' })}`
    try {
      const result = await deps.runAction(def.name, fitInput(def, { ...held.input, confirmer: true }), ctx())
      const failure = failureText(result)
      if (failure) {
        await closeConfirm(payload, heldId, false, `${stamp} — échec.\n${failure}`).catch(() => null)
        return { ok: false, text: failure }
      }
      await closeConfirm(payload, heldId, true, `${stamp} : ${def.title}.\n${formatOutcome(result)}`).catch(() => null)
      // Les autres propriétaires voient la décision : plus de double clic, plus de doute.
      await notifyStaff(`✅ ${stamp} : ${def.title}.`, { exceptUserId: principal.userId }).catch(() => null)
      const follow = reportFollowUp(result)
      return done({ ok: true, text: `Fait : ${def.title}.\n${formatOutcome(result)}`, followUps: follow ? [follow] : [] })
    } catch (e) {
      await closeConfirm(payload, heldId, false, `${stamp} : ${def.title} — échec (${errText(e)}).`).catch(() => null)
      return { ok: false, text: `Refusé : ${errText(e)}` }
    }
  }
  if (cb.op === 'x') {
    const def = confirmed ? actions.find((x) => x.name === confirmed.name) : undefined
    if (!confirmed || !def) return { ok: false, text: 'Bouton expiré ou action indisponible.' }
    try {
      const result = await deps.runAction(def.name, fitInput(def, confirmed.input), ctx())
      const failure = failureText(result)
      if (failure) return { ok: false, text: failure }
      const follow = reportFollowUp(result)
      return done({ ok: true, text: `Fait : ${def.title} (${cb.ref}).\n${formatOutcome(result)}`, followUps: follow ? [follow] : [] })
    } catch (e) {
      return { ok: false, text: `Refusé : ${errText(e)}` }
    }
  }
  const a = resolveAction(actions, cb.op === 'p' ? COMMAND_ACTIONS.publier : COMMAND_ACTIONS.rejeter)
  if (!a) return { ok: false, text: `Action « ${cb.op === 'p' ? 'publier' : 'rejeter'} » indisponible pour votre compte.` }
  try {
    const result = await deps.runAction(a.name, fitInput(a, { ...refInput(cb.ref), ...(cb.op === 'r' ? { motif: `Rejeté depuis ${LABEL[channel] ?? channel} par ${principal.name}` } : {}) }), ctx())
    const failure = failureText(result)
    if (failure) return { ok: false, text: failure }
    const follow = cb.op === 'p' ? reportFollowUp(result) : null
    return done({ ok: true, text: `${cb.op === 'p' ? 'Publié' : 'Rejeté'} (${cb.ref}).\n${formatOutcome(result)}`, followUps: follow ? [follow] : [] })
  } catch (e) {
    return { ok: false, text: `Refusé : ${errText(e)}` }
  }
}

/** La fiche a-t-elle été modifiée après l’émission du bouton (horodatage en secondes, 2 s de tolérance) ? */
export async function changedSince(payload: Payload, collection: string, id: number, at: number): Promise<boolean | 'absent'> {
  try {
    const doc = (await payload.findByID({ collection: collection as never, id, depth: 0, draft: true, overrideAccess: true })) as unknown as { updatedAt?: string } | null
    if (!doc) return 'absent'
    const t = doc.updatedAt ? Date.parse(doc.updatedAt) : NaN
    return Number.isFinite(t) && t > (at + 2) * 1000
  } catch {
    return 'absent'
  }
}

const PHOTO_PROMPT = [
  'Photo envoyée à DALIL (devanture, carte de visite, panneau). Recopie seulement ce qui est lisible.',
  'Réponds uniquement en JSON : {"nom": …, "adresse": …, "telephone": …, "horaires": …}.',
  'Un champ illisible ou absent vaut null. N’invente rien, ne complète rien.',
].join(' ')

const SCREEN_PROMPT = [
  'Image envoyée par l’équipe DALIL avec une consigne (souvent une capture d’écran du site).',
  'Recopie en lignes courtes le texte lisible utile : noms, titres, adresses, villes, prix, mentions comme « Exemple ».',
  'Puis dis en une phrase ce que montre l’image (ex. « fiche d’un praticien sur le site »). N’invente rien. 800 caractères au plus.',
].join(' ')

/** Texte lu sur une photo de l’équipe (null si illisible ou IA indisponible). Rien n’est enregistré dans la médiathèque. */
async function readPhoto(msg: Inbound): Promise<string | null> {
  const file = await msg.photo!.load().catch(() => null)
  if (!file) return null
  const clean = cleanImage(Buffer.from(file.bytes))
  if ('error' in clean) return null
  const raw = await readImage(new Uint8Array(clean.data), clean.mimetype, SCREEN_PROMPT).catch(() => null)
  return raw?.trim() ? raw.trim().slice(0, 1200) : null
}

async function photoDraft(payload: Payload, msg: Inbound, principal: Extract<Principal, { kind: 'staff' }>, caption: string, actions: ActionDef[], run: (a: ActionDef, i: Record<string, unknown>) => Promise<string>, reply: Reply) {
  const file = await msg.photo!.load()
  if (!file) return reply('Photo non reçue, renvoyez-la.')
  const clean = cleanImage(Buffer.from(file.bytes))
  if ('error' in clean) return reply(clean.error)
  let mediaId: number | null = null
  try {
    const m = await payload.create({ collection: 'media', overrideAccess: true, data: { alt: `Photo reçue par ${LABEL[msg.channel]} (${principal.name}) — à contrôler`, moderation: 'to-check' } as never, file: { data: clean.data, mimetype: clean.mimetype, name: `${crypto.randomUUID()}.${clean.ext}`, size: clean.data.length } })
    mediaId = m.id as number
  } catch (e) {
    return reply(`Photo non enregistrée : ${errText(e)}`)
  }
  const raw = await readImage(new Uint8Array(clean.data), clean.mimetype, PHOTO_PROMPT)
  const info = parseInfo(raw)
  const draft = resolveAction(actions, COMMAND_ACTIONS.brouillon)
  if (!info && !caption) return reply(`Photo enregistrée (n° ${mediaId}, à contrôler). ${raw === null ? 'Lecture automatique indisponible' : 'Rien de lisible'} : envoyez le nom et l’adresse en texte.`)
  if (!draft) return reply(`Photo enregistrée (n° ${mediaId}, à contrôler). Création de brouillon indisponible pour votre compte.`)
  const lines = [info?.nom && `Nom : ${info.nom}`, info?.adresse && `Adresse : ${info.adresse}`, info?.telephone && `Téléphone : ${info.telephone}`, info?.horaires && `Horaires : ${info.horaires}`, caption && `Note : ${caption}`].filter(Boolean).join('\n')
  return run(draft, textInput(draft, lines, { nom: info?.nom, name: info?.nom, adresse: info?.adresse, address: info?.adresse, telephone: info?.telephone, phone: info?.telephone, horaires: info?.horaires, photo: mediaId, mediaId, media: mediaId }))
}

type PhotoInfo = { nom?: string; adresse?: string; telephone?: string; horaires?: string }
function parseInfo(raw: string | null): PhotoInfo | null {
  const m = raw?.match(/\{[\s\S]*\}/)
  if (!m) return null
  try {
    const j = JSON.parse(m[0]) as Record<string, unknown>
    const s = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 300) : undefined)
    const out = { nom: s(j.nom), adresse: s(j.adresse), telephone: s(j.telephone), horaires: s(j.horaires) }
    return Object.values(out).some(Boolean) ? out : null
  } catch {
    return null
  }
}

async function defi(payload: Payload, msg: Inbound, principal: Principal, user: UserRow | null, wilaya: string, theme: string, actions: ActionDef[], run: (a: ActionDef, i: Record<string, unknown>) => Promise<string>, reply: Reply) {
  if (!isPublisher(principal) || !user) return reply('Défi réservé aux comptes patron et admin.')
  const a = resolveAction(actions, ['preparer_defi', 'defi'])
  if (a) return run(a, fitInput(a, { wilaya, theme, theme_defi: theme }))
  // Sans action dédiée : brouillon dans les publications du canal (module communication), publié après clic.
  const text = [`Défi DALIL — ${wilaya}`, `Thème : ${theme}`, '', `Vous connaissez une bonne adresse à ${wilaya} ? Proposez-la sur mydalil.com : l’équipe la vérifie avant publication.`].join('\n')
  try {
    const req = await createLocalReq({ user: { ...user, collection: 'users' } as never, context: { channel: msg.channel } }, payload)
    const post = await payload.create({ collection: 'telegram-posts', data: { title: `Défi ${wilaya} — ${theme}`.slice(0, 120), status: 'draft', text } as never, req, overrideAccess: false, depth: 0 })
    const data = signCallback('t', String(post.id))
    return reply(`Brouillon du défi (publication #${post.id}) :\n\n${text}\n\nModifiable dans /admin avant publication.`, data ? [[{ text: 'Publier', data }]] : undefined)
  } catch (e) {
    return reply(`Refusé : ${errText(e)}`)
  }
}
