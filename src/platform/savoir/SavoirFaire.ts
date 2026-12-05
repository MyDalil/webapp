import type { CollectionConfig } from 'payload'
import { isAdmin, isStaff } from '@/platform/access'
import { resetSavoirCache } from './store'

/**
 * Savoir-faire de l’agent (5 déc. 2026, décision de Rad) : mémoire durable de l’orchestrateur DALIL.
 * L’agent propose (« Souhaites-tu que je mette ça en place ? »), Rad ou Saïd valide d’un clic signé, l’agent l’applique
 * ensuite à chaque demande qui s’y rapporte, sur tous les canaux (Telegram, WhatsApp, IA par MCP, /admin).
 * Texte simple, indépendant du modèle d’IA. Un savoir-faire guide l’agent ; il ne lui donne aucun droit :
 * publier, envoyer, payer restent confirmés par un humain. Historique conservé : on retire, on ne supprime pas.
 */
export const SavoirFaire: CollectionConfig = {
  slug: 'savoir-faire',
  labels: { singular: 'Savoir-faire', plural: 'Savoir-faire' },
  admin: {
    group: 'Pilotage',
    useAsTitle: 'titre',
    defaultColumns: ['titre', 'statut', 'portee', 'usages', 'validePar', 'updatedAt'],
    description: 'Ce que l’agent a appris et que Rad ou Saïd ont validé. Il l’applique sur Telegram, WhatsApp et les IA (MCP). Retirer plutôt que supprimer.',
  },
  defaultSort: '-updatedAt',
  access: { read: isStaff, create: isAdmin, update: isAdmin, delete: isAdmin },
  hooks: { afterChange: [() => resetSavoirCache()], afterDelete: [() => resetSavoirCache()] },
  fields: [
    { name: 'titre', type: 'text', required: true, maxLength: 120, label: 'Titre', admin: { description: 'Une phrase : ce que l’agent fait.' } },
    { name: 'quand', type: 'textarea', required: true, maxLength: 600, label: 'Quand l’appliquer', admin: { description: 'Le type de demande ou la situation qui déclenche ce savoir-faire.' } },
    { name: 'consigne', type: 'textarea', required: true, maxLength: 2000, label: 'Consigne', admin: { description: 'Ce que l’agent fait, étape par étape, avec les outils du registre.' } },
    { name: 'motsCles', type: 'text', maxLength: 200, label: 'Mots-clés', admin: { description: 'Séparés par des virgules. Servent à retrouver le savoir-faire.' } },
    {
      type: 'row',
      fields: [
        {
          name: 'statut',
          type: 'select',
          required: true,
          defaultValue: 'propose',
          index: true,
          label: 'Statut',
          options: [
            { label: 'Proposé (en attente)', value: 'propose' },
            { label: 'Validé (appliqué)', value: 'valide' },
            { label: 'Refusé', value: 'refuse' },
            { label: 'Retiré', value: 'retire' },
          ],
        },
        {
          name: 'portee',
          type: 'select',
          required: true,
          defaultValue: 'si_pertinent',
          label: 'Portée',
          options: [
            { label: 'Si la demande s’y rapporte', value: 'si_pertinent' },
            { label: 'Toujours (règle générale)', value: 'toujours' },
          ],
        },
      ],
    },
    { name: 'remplace', type: 'relationship', relationTo: 'savoir-faire', label: 'Remplace', admin: { description: 'Version précédente, retirée à la validation de celle-ci.' } },
    {
      type: 'row',
      fields: [
        { name: 'proposePar', type: 'text', label: 'Proposé par', admin: { readOnly: true } },
        { name: 'origine', type: 'text', label: 'Origine', admin: { readOnly: true, description: 'Canal et fil de travail.' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'validePar', type: 'relationship', relationTo: 'users', label: 'Décidé par', admin: { readOnly: true } },
        { name: 'decideLe', type: 'date', label: 'Décidé le', admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'usages', type: 'number', defaultValue: 0, min: 0, label: 'Utilisations', admin: { readOnly: true } },
        { name: 'dernierUsage', type: 'date', label: 'Dernière utilisation', admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
      ],
    },
  ],
}
