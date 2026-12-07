import type { CollectionConfig } from 'payload'
import { isAdmin, isStaff } from '@/platform/access'

/**
 * Opérations à confirmer (7 déc. 2026, demande de Rad) : toute action d’administration préparée par l’IA (Telegram,
 * WhatsApp, /admin, Claude, ChatGPT par MCP) avec son entrée complète (champs, motif, liste de fiches…).
 * Le bouton ou le lien signé ne porte que le numéro de l’opération ; Rad ou Saïd confirment d’un clic.
 * Usage unique, 7 jours. Journal gardé : on ne supprime pas, l’opération passe « faite », « échouée » ou « expirée ».
 */
export const Operations: CollectionConfig = {
  slug: 'operations',
  labels: { singular: 'Opération à confirmer', plural: 'Opérations à confirmer' },
  admin: {
    group: 'Pilotage',
    useAsTitle: 'titre',
    defaultColumns: ['titre', 'statut', 'canal', 'expireLe', 'updatedAt'],
    description: 'Actions d’administration préparées par l’IA et confirmées d’un clic signé (Telegram, WhatsApp, /admin, lien).',
  },
  defaultSort: '-updatedAt',
  access: { read: isStaff, create: isAdmin, update: isAdmin, delete: isAdmin },
  fields: [
    { name: 'titre', type: 'text', required: true, maxLength: 300, label: 'Opération' },
    { name: 'action', type: 'text', required: true, index: true, label: 'Action du registre' },
    { name: 'entree', type: 'json', required: true, label: 'Entrée de l’action' },
    {
      type: 'row',
      fields: [
        {
          name: 'statut',
          type: 'select',
          required: true,
          defaultValue: 'a_confirmer',
          index: true,
          label: 'Statut',
          options: [
            { label: 'À confirmer', value: 'a_confirmer' },
            { label: 'En cours', value: 'en_cours' },
            { label: 'Faite', value: 'faite' },
            { label: 'Échouée', value: 'echouee' },
          ],
        },
        { name: 'canal', type: 'text', label: 'Canal' },
        { name: 'expireLe', type: 'date', required: true, label: 'Expire le' },
      ],
    },
    { type: 'row', fields: [{ name: 'demandePar', type: 'relationship', relationTo: 'users', label: 'Préparée pour' }, { name: 'confirmePar', type: 'relationship', relationTo: 'users', label: 'Confirmée par' }] },
    { name: 'resultat', type: 'textarea', label: 'Résultat' },
  ],
}
