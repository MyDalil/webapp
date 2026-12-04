import { revalidateTag } from 'next/cache'
import type { GlobalAfterChangeHook, GlobalBeforeChangeHook, GlobalConfig, Payload } from 'payload'
import { isAdmin, isPatronField, isStaff } from '@/platform/access'
import { revalidateLangs } from '@/platform/revalidate'
import { DEFAULT_OFF_MESSAGE, normalizeOff, pathsForKeys } from './sections'

export type KillSwitch = 'off' | 'drain' | 'stop' | 'cut'

/** Horodate l’arrêt général et note qui l’a déclenché. */
const stamp: GlobalBeforeChangeHook = ({ data, originalDoc, req }) => {
  if (data.killSwitch && data.killSwitch !== originalDoc?.killSwitch) {
    data.killSwitchAt = new Date().toISOString()
    data.killSwitchBy = (req.user as { name?: string } | null)?.name ?? 'Système'
  }
  return data
}

/** Rubriques ou catégories basculées : cache `controls` vidé et pages concernées rafraîchies (trois langues). */
const refreshSections: GlobalAfterChangeHook = ({ doc, previousDoc }) => {
  const before = new Set(normalizeOff((previousDoc as { offSections?: unknown } | undefined)?.offSections))
  const after = new Set(normalizeOff((doc as { offSections?: unknown }).offSections))
  const changed = [...before, ...after].filter((k) => before.has(k) !== after.has(k))
  const messageChanged = (previousDoc as { offMessage?: string } | undefined)?.offMessage !== (doc as { offMessage?: string }).offMessage
  try {
    revalidateTag('controls', { expire: 0 })
    for (const path of pathsForKeys(messageChanged ? [...after] : changed)) revalidateLangs(path)
  } catch {
    /* hors contexte Next (CLI, tâches) */
  }
  return doc
}

/** Commandes de sécurité de DALIL : arrêt général, IA des agents, Telegram, maintenance, budgets. */
export const Controls: GlobalConfig = {
  slug: 'controls',
  label: 'Commandes et sécurité',
  admin: { group: 'Système' },
  access: { read: isStaff, update: isAdmin },
  hooks: { beforeChange: [stamp], afterChange: [refreshSections] },
  fields: [
    {
      name: 'killSwitch',
      type: 'select',
      label: 'Arrêt général',
      required: true,
      defaultValue: 'off',
      options: [
        { label: 'Désactivé — tout fonctionne', value: 'off' },
        { label: 'Finir puis arrêter — les agents finissent l’étape en cours, puis s’arrêtent', value: 'drain' },
        { label: 'Arrêter maintenant — les agents s’arrêtent à l’étape suivante', value: 'stop' },
        { label: 'Tout couper — agents, IA et Telegram coupés', value: 'cut' },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'killSwitchAt', type: 'date', label: 'Déclenché le', admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
        { name: 'killSwitchBy', type: 'text', label: 'Par', admin: { readOnly: true } },
      ],
    },
    { name: 'killSwitchReason', type: 'text', label: 'Raison de l’arrêt' },
    {
      type: 'row',
      fields: [
        { name: 'agentsEnabled', type: 'checkbox', label: 'Agents IA actifs', defaultValue: true },
        { name: 'telegramEnabled', type: 'checkbox', label: 'Bot Telegram actif', defaultValue: true },
        { name: 'maintenance', type: 'checkbox', label: 'Site en maintenance', defaultValue: false },
      ],
    },
    {
      name: 'agentsMonthlyBudgetUsd',
      type: 'number',
      label: 'Budget mensuel total des agents (USD)',
      min: 0,
      admin: { description: 'Vide = aucun agent ne travaille. Chaque agent a aussi son propre plafond.' },
    },
    {
      name: 'notifications',
      type: 'group',
      label: 'Notifications des agents',
      admin: { description: 'Avant, pendant et après chaque action, avec le travail joint. Le fil de l’admin est toujours servi.' },
      fields: (['before', 'during', 'after', 'order'] as const).map((phase) => ({
        name: phase,
        type: 'select' as const,
        hasMany: true,
        label: { before: 'Avant (le plan de l’agent)', during: 'Pendant (chaque étape clé)', after: 'Après (le travail joint)', order: 'Ordres (pause, annulation, directive)' }[phase],
        defaultValue: { before: ['admin', 'telegram_said', 'telegram_rad'], during: ['admin'], after: ['admin', 'telegram_said', 'telegram_rad', 'email'], order: ['admin', 'telegram_said', 'telegram_rad'] }[phase],
        options: [
          { value: 'admin', label: 'Fil de l’admin' },
          { value: 'telegram_said', label: 'Telegram de Saïd' },
          { value: 'telegram_rad', label: 'Telegram de Rad' },
          { value: 'email', label: 'Email de l’équipe' },
        ],
      })),
    },
    {
      name: 'offSections',
      type: 'json',
      label: 'Rubriques et catégories coupées',
      defaultValue: [],
      admin: { description: 'Se règle dans /admin/rubriques (un interrupteur par ligne). Clés : r:<rubrique>, c:<secteur>/<catégorie>.' },
    },
    {
      name: 'offMessage',
      type: 'text',
      label: 'Message public d’une partie coupée (français)',
      maxLength: 300,
      admin: { description: `Vide = « ${DEFAULT_OFF_MESSAGE.fr} » (anglais et arabe : message par défaut).` },
    },
    {
      name: 'telegramChannelId',
      type: 'text',
      label: 'Canal Telegram (identifiant ou @nom)',
      access: { update: isPatronField },
      admin: { description: 'Modifiable par le patron seulement. Le bot doit être administrateur du canal.' },
    },
    {
      name: 'notifyRecipients',
      type: 'array',
      label: 'Destinataires Telegram (notifications et bilan du matin)',
      admin: { description: 'Vide = le ou les comptes patron (Saïd). Chaque compte doit avoir son « Identifiant Telegram ». Le champ « Équipe » prépare l’envoi des comptes rendus par équipe (pas encore utilisé).' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'user', type: 'relationship', relationTo: 'users', required: true, label: 'Compte' },
            { name: 'team', type: 'text', label: 'Équipe (à venir)' },
          ],
        },
      ],
    },
    { name: 'morningBrief', type: 'checkbox', label: 'Bilan du matin (8 h, heure d’Alger) sur Telegram', defaultValue: true },
  ],
}

export type ControlsDoc = { killSwitch: KillSwitch; agentsEnabled?: boolean | null; telegramEnabled?: boolean | null; maintenance?: boolean | null; agentsMonthlyBudgetUsd?: number | null; telegramChannelId?: string | null; offSections?: unknown; offMessage?: string | null; notifyRecipients?: { user?: number | { id: number } | null; team?: string | null }[] | null; morningBrief?: boolean | null }

/** Lecture serveur des commandes (sans contrôle d’accès). */
export async function getControls(payload: Payload): Promise<ControlsDoc> {
  return (await payload.findGlobal({ slug: 'controls', overrideAccess: true, depth: 0 })) as unknown as ControlsDoc
}

/** Un agent peut-il faire une étape de plus maintenant ? */
export async function agentsMayRun(payload: Payload): Promise<{ ok: true } | { ok: false; reason: string }> {
  const c = await getControls(payload)
  if (c.killSwitch === 'stop' || c.killSwitch === 'cut') return { ok: false, reason: 'Arrêt général actif.' }
  if (c.killSwitch === 'drain') return { ok: false, reason: 'Arrêt général : finir puis arrêter.' }
  if (!c.agentsEnabled) return { ok: false, reason: 'Agents désactivés.' }
  if (!c.agentsMonthlyBudgetUsd) return { ok: false, reason: 'Budget des agents non défini.' }
  return { ok: true }
}
