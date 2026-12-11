import type { CollectionConfig } from 'payload'
import { isStaff } from '@/platform/access'

/**
 * Échanges écrits entre un membre et une fiche (praticien : « Demandes de patients » ; établissement : messagerie).
 * Les échanges restent dans DALIL (règle Doctolib) : aucun numéro affiché. Lecture et écriture par le serveur seulement.
 */
export const FicheMessages: CollectionConfig = {
  slug: 'fiche-messages',
  labels: { singular: 'Message', plural: 'Messages des fiches' },
  admin: { group: 'Membres et messages', useAsTitle: 'body', defaultColumns: ['targetCollection', 'targetId', 'member', 'from', 'body', 'createdAt'] },
  access: { read: isStaff, create: isStaff, update: isStaff, delete: isStaff },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'targetCollection', type: 'select', required: true, index: true, label: 'Fiche', options: [{ label: 'Praticien', value: 'practitioners' }, { label: 'Établissement', value: 'places' }] },
        { name: 'targetId', type: 'text', required: true, index: true, label: 'Identifiant de la fiche' },
        { name: 'member', type: 'relationship', relationTo: 'members', required: true, index: true, label: 'Membre' },
      ],
    },
    { type: 'row', fields: [{ name: 'from', type: 'select', required: true, label: 'Auteur du message', options: [{ label: 'Membre', value: 'member' }, { label: 'Professionnel', value: 'pro' }, { label: 'DALIL', value: 'system' }] }, { name: 'readAt', type: 'date', label: 'Lu le' }] },
    { name: 'body', type: 'textarea', required: true, maxLength: 2000 },
  ],
}
