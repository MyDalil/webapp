import type { CollectionConfig } from 'payload'
import { isAdmin, isStaff } from '@/platform/access'

/**
 * Rappels de l’équipe (5 déc. 2026, demande de Rad) : « relance-moi dans 7 jours ».
 * Programmés depuis /admin, le bot ou une IA (actions `programmer_rappel`, `lister_rappels`, `annuler_rappel`) ;
 * envoyés sur Telegram à l’équipe par la tâche quotidienne (2 h UTC), sans réveil supplémentaire.
 */
export const Reminders: CollectionConfig = {
  slug: 'rappels',
  labels: { singular: 'Rappel', plural: 'Rappels' },
  admin: { group: 'Communication', useAsTitle: 'texte', defaultColumns: ['texte', 'echeance', 'statut', 'auteur'] },
  access: { read: isStaff, create: isStaff, update: isStaff, delete: isAdmin },
  fields: [
    { name: 'texte', type: 'textarea', required: true, label: 'Texte du rappel' },
    { name: 'echeance', type: 'date', required: true, index: true, label: 'Date', admin: { description: 'Envoyé sur Telegram à l’équipe la nuit qui suit cette date (2 h UTC).' } },
    {
      name: 'statut',
      type: 'select',
      required: true,
      defaultValue: 'a_envoyer',
      index: true,
      options: [
        { label: 'À envoyer', value: 'a_envoyer' },
        { label: 'Envoyé', value: 'envoye' },
        { label: 'Annulé', value: 'annule' },
      ],
    },
    { name: 'auteur', type: 'text', admin: { readOnly: true } },
    { name: 'envoyeLe', type: 'date', admin: { readOnly: true } },
  ],
}
