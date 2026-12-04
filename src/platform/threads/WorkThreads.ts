import type { CollectionConfig } from 'payload'
import { isAdmin, isStaff } from '@/platform/access'

/**
 * Fils de travail (4 déc. 2026, décision de Rad) : le travail d’un membre de l’équipe appartient à son COMPTE, pas
 * à un chat. Une tâche commencée sur Telegram se reprend dans Claude, ChatGPT, Gemini (MCP) ou WhatsApp, et
 * inversement. Un fil garde : les étapes (messages, actions, brouillons, confirmations), la mémoire courte de
 * l’agent conversationnel et les confirmations en attente (bouton ou lien signé). Écrit par le serveur seulement.
 */
export const WorkThreads: CollectionConfig = {
  slug: 'work-threads',
  labels: { singular: 'Fil de travail', plural: 'Fils de travail' },
  admin: { group: 'Pilotage', useAsTitle: 'title', defaultColumns: ['title', 'user', 'status', 'lastChannel', 'updatedAt'], description: 'Travail en cours de chaque compte, commun à Telegram, WhatsApp et aux IA (MCP).' },
  defaultSort: '-updatedAt',
  access: { read: isStaff, create: isAdmin, update: isAdmin, delete: isAdmin },
  fields: [
    { name: 'user', type: 'relationship', relationTo: 'users', required: true, index: true, label: 'Compte' },
    { name: 'title', type: 'text', label: 'Sujet' },
    {
      name: 'status',
      type: 'select',
      label: 'État',
      defaultValue: 'open',
      index: true,
      options: [
        { label: 'En cours', value: 'open' },
        { label: 'Terminé', value: 'done' },
      ],
    },
    { type: 'row', fields: [{ name: 'originChannel', type: 'text', label: 'Commencé sur' }, { name: 'lastChannel', type: 'text', label: 'Dernier canal' }] },
    {
      name: 'steps',
      type: 'array',
      label: 'Étapes',
      admin: { readOnly: true },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'at', type: 'date', label: 'Quand', admin: { date: { pickerAppearance: 'dayAndTime' } } },
            { name: 'channel', type: 'text', label: 'Canal' },
            { name: 'kind', type: 'text', label: 'Type' },
            { name: 'ref', type: 'text', label: 'Référence' },
          ],
        },
        { name: 'text', type: 'textarea', label: 'Détail' },
        { name: 'link', type: 'text', label: 'Lien' },
      ],
    },
    { name: 'memory', type: 'json', label: 'Mémoire de la conversation', admin: { readOnly: true } },
    { name: 'pending', type: 'json', label: 'Confirmations en attente', admin: { readOnly: true } },
  ],
}
