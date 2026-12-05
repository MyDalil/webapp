import type { CollectionConfig } from 'payload'
import { isAdmin, isStaff } from '@/platform/access'

/**
 * Demandes de développement (5 déc. 2026, décision de Rad) : neutres vis-à-vis de l’outil qui code.
 * L’IA propose ; Rad ou Saïd lancent d’un clic signé → issue GitHub étiquetée `a-coder` ; prise par Claude Code
 * (tâche planifiée), Codex (@codex) ou l’IA locale (MCP : demandes_developpement, prendre_demande_dev, livrer_demande_dev).
 * L’état suit GitHub (issue fermée, pull request liée) à chaque lecture.
 */
export const STATUTS = [
  { label: 'Proposée (à lancer)', value: 'proposee' },
  { label: 'À coder (issue ouverte)', value: 'a-coder' },
  { label: 'En cours', value: 'en-cours' },
  { label: 'Pull request ouverte', value: 'pr-ouverte' },
  { label: 'Terminée', value: 'terminee' },
  { label: 'Refusée', value: 'refusee' },
] as const
export const OUTILS = [
  { label: 'Claude Code', value: 'claude-code' },
  { label: 'Codex', value: 'codex' },
  { label: 'IA locale', value: 'ia-locale' },
  { label: 'Humain', value: 'humain' },
] as const

export const DemandesDev: CollectionConfig = {
  slug: 'demandes-dev',
  labels: { singular: 'Demande de développement', plural: 'Demandes de développement' },
  admin: {
    group: 'Pilotage',
    useAsTitle: 'titre',
    defaultColumns: ['titre', 'statut', 'prisePar', 'issue', 'updatedAt'],
    description: 'Code proposé par l’IA de DALIL. Lancer = issue GitHub « a-coder », prise par Claude Code, Codex ou l’IA locale. Toujours une branche depuis preview et une pull request vers preview.',
  },
  defaultSort: '-updatedAt',
  access: { read: isStaff, create: isStaff, update: isAdmin, delete: isAdmin },
  fields: [
    { name: 'titre', type: 'text', required: true, maxLength: 120, label: 'Titre' },
    { name: 'description', type: 'textarea', required: true, maxLength: 6000, label: 'Besoin', admin: { description: 'Le problème, le résultat attendu, les fichiers ou modules concernés si connus.' } },
    { name: 'criteres', type: 'textarea', maxLength: 3000, label: 'Critères d’acceptation' },
    {
      type: 'row',
      fields: [
        { name: 'statut', type: 'select', required: true, defaultValue: 'proposee', index: true, label: 'Statut', options: STATUTS.map((s) => ({ ...s })) },
        { name: 'prisePar', type: 'select', label: 'Pris par', options: OUTILS.map((o) => ({ ...o })) },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'issue', type: 'number', label: 'Issue GitHub n°', admin: { readOnly: true } },
        { name: 'issueUrl', type: 'text', label: 'Issue', admin: { readOnly: true } },
        { name: 'prUrl', type: 'text', label: 'Pull request' },
      ],
    },
    { name: 'demandeePar', type: 'text', label: 'Demandée par', admin: { readOnly: true } },
  ],
}
