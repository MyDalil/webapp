import type { CollectionConfig } from 'payload'
import { isAdmin } from '@/platform/access'

/**
 * Demandes à confirmer (7 déc. 2026, décision de Rad : « le bot applique toute demande d’un administrateur, après
 * confirmation »). Une action d’administration dont l’entrée ne tient pas dans un bouton (email, texte, plusieurs champs)
 * est gardée ici ; le bouton ou le lien signé porte seulement son numéro (« p-12 »). Un clic d’administrateur exécute
 * l’entrée gardée, une seule fois. Rien n’est écrit à la main : journal en lecture pour l’équipe.
 */
export const Confirmations: CollectionConfig = {
  slug: 'confirmations',
  labels: { singular: 'Demande à confirmer', plural: 'Demandes à confirmer' },
  admin: {
    group: 'Système',
    useAsTitle: 'titre',
    defaultColumns: ['titre', 'statut', 'demandePar', 'createdAt'],
    description: 'Demandes préparées par le bot, en attente du clic signé d’un administrateur. Valables 7 jours, une seule fois.',
  },
  defaultSort: '-createdAt',
  access: { read: isAdmin, create: () => false, update: () => false, delete: isAdmin },
  fields: [
    { name: 'titre', type: 'text', required: true, label: 'Demande' },
    { name: 'action', type: 'text', required: true, index: true, label: 'Action' },
    { name: 'entree', type: 'json', required: true, label: 'Détail' },
    { name: 'demandePar', type: 'relationship', relationTo: 'users', label: 'Demandée par' },
    {
      name: 'statut',
      type: 'select',
      required: true,
      defaultValue: 'attente',
      index: true,
      label: 'Statut',
      options: [
        { label: 'En attente', value: 'attente' },
        { label: 'Faite', value: 'faite' },
        { label: 'Échec', value: 'echec' },
      ],
    },
    { name: 'resultat', type: 'textarea', label: 'Résultat' },
  ],
}
