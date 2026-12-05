import type { CollectionConfig } from 'payload'
import { isAdmin } from '@/platform/access'
import { CATEGORIES, DEVISES } from './report'

/**
 * Dépenses de DALIL (5 déc. 2026, décision de Rad) : dictées au bot ou saisies ici, récurrentes déclarées une fois,
 * coûts Vercel et IA importés chaque mois. Une dépense préparée par l’IA reste « proposée » jusqu’au clic de Rad ou
 * Saïd ; une saisie dans /admin est validée d’emblée. Rapport mensuel le 1er (Telegram et email).
 */
export const Depenses: CollectionConfig = {
  slug: 'depenses',
  labels: { singular: 'Dépense', plural: 'Dépenses' },
  admin: {
    group: 'Pilotage',
    useAsTitle: 'libelle',
    defaultColumns: ['libelle', 'montant', 'devise', 'date', 'categorie', 'recurrence', 'statut'],
    description: 'Une dépense récurrente se déclare une fois (mensuelle ou annuelle) ; elle compte chaque mois jusqu’à sa date de fin. Coûts Vercel et IA importés le 1er du mois.',
  },
  defaultSort: '-date',
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  fields: [
    { name: 'libelle', type: 'text', required: true, maxLength: 160, label: 'Libellé' },
    {
      type: 'row',
      fields: [
        { name: 'montant', type: 'number', required: true, min: 0, label: 'Montant' },
        { name: 'devise', type: 'select', required: true, defaultValue: 'EUR', label: 'Devise', options: DEVISES.map((d) => ({ label: d, value: d })) },
        { name: 'date', type: 'date', required: true, index: true, label: 'Date (début si récurrente)', admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' } } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'categorie', type: 'select', required: true, defaultValue: 'autre', index: true, label: 'Catégorie', options: CATEGORIES.map((c) => ({ label: c.label, value: c.value })) },
        { name: 'fournisseur', type: 'text', maxLength: 80, label: 'Fournisseur' },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'recurrence', type: 'select', required: true, defaultValue: 'aucune', label: 'Récurrence', options: [{ label: 'Ponctuelle', value: 'aucune' }, { label: 'Chaque mois', value: 'mensuelle' }, { label: 'Chaque année', value: 'annuelle' }] },
        { name: 'fin', type: 'date', label: 'Fin (récurrente)', admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' }, condition: (d) => d?.recurrence && d.recurrence !== 'aucune' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'statut', type: 'select', required: true, defaultValue: 'validee', index: true, label: 'Statut', options: [{ label: 'Proposée par l’IA (à valider)', value: 'proposee' }, { label: 'Validée', value: 'validee' }] },
        { name: 'source', type: 'select', required: true, defaultValue: 'saisie', label: 'Source', admin: { readOnly: true }, options: [{ label: 'Saisie dans /admin', value: 'saisie' }, { label: 'Conversation (bot, IA)', value: 'conversation' }, { label: 'Import Vercel', value: 'import-vercel' }, { label: 'Import IA', value: 'import-ia' }] },
      ],
    },
    { name: 'note', type: 'textarea', maxLength: 1000, label: 'Note' },
    { name: 'cle', type: 'text', unique: true, index: true, admin: { hidden: true }, label: 'Clé d’import' },
  ],
}
