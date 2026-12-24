import { APIError, type CollectionConfig } from 'payload'
import { isAdmin, isStaff } from '@/platform/access'

/**
 * Demandes de développement (5 déc. 2026, décision de Rad) : neutres vis-à-vis de l’outil qui code.
 * L’IA propose ; Rad ou Saïd lancent d’un clic signé → issue GitHub étiquetée `a-coder` ; prise par Claude Code
 * (tâche planifiée), Codex (@codex) ou l’IA locale (MCP : demandes_developpement, prendre_demande_dev, livrer_demande_dev).
 * Seule la file de développement peut lier l’approbation, une issue et une pull request.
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
  disableDuplicate: true,
  labels: { singular: 'Demande de développement', plural: 'Demandes de développement' },
  admin: {
    group: 'Pilotage',
    useAsTitle: 'titre',
    defaultColumns: ['titre', 'statut', 'prisePar', 'issue', 'updatedAt'],
    description: 'Un ordre enregistré conserve son texte pour garantir une validation fidèle par Rad ou Saïd. Les statuts sont automatiques, sauf le refus. Consultez votre agent pour le détail du suivi et la reprise sur la même branche.',
  },
  defaultSort: '-updatedAt',
  access: { read: isAdmin, create: isStaff, update: isAdmin, delete: isAdmin },
  hooks: {
    // admin.readOnly seul ne protège ni REST ni GraphQL. Aucun identifiant fourni par le
    // client n’est retenu. L’admin garde la possibilité de refuser un développement.
    beforeValidate: [({ data, operation, originalDoc }) => {
      if (!data) return data
      const { titre, description, criteres, statut } = data
      if (operation === 'create') return { titre, description, criteres, statut: 'proposee' }
      if (['titre', 'description', 'criteres'].some((key) => data[key] !== undefined && (data[key] ?? '') !== (originalDoc?.[key] ?? '')))
        throw new APIError('Le texte de la demande est figé pour préserver sa validation. Refusez-la et proposez la version corrigée.', 409)
      if (statut && statut !== originalDoc?.statut && statut !== 'refusee')
        throw new APIError('Seul le refus est manuel. Demandez à votre agent de vérifier ou reprendre la demande.', 409)
      return statut === 'refusee' ? { statut } : {}
    }],
  },
  fields: [
    { name: 'titre', type: 'text', required: true, maxLength: 120, label: 'Titre' },
    { name: 'description', type: 'textarea', required: true, maxLength: 6000, label: 'Besoin', admin: { description: 'Le problème, le résultat attendu, les fichiers ou modules concernés si connus.' } },
    { name: 'criteres', type: 'textarea', maxLength: 3000, label: 'Critères d’acceptation' },
    {
      type: 'row',
      fields: [
        { name: 'statut', type: 'select', required: true, defaultValue: 'proposee', index: true, label: 'Statut', options: STATUTS.map((s) => ({ ...s })), admin: { description: 'Automatique, sauf le refus. Demandez à votre agent le détail ou une reprise.' } },
        { name: 'prisePar', type: 'select', label: 'Pris par', options: OUTILS.map((o) => ({ ...o })), admin: { readOnly: true } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'issue', type: 'number', label: 'Issue GitHub n°', admin: { readOnly: true } },
        { name: 'issueUrl', type: 'text', label: 'Issue', admin: { readOnly: true } },
        { name: 'prUrl', type: 'text', label: 'Pull request', admin: { readOnly: true } },
      ],
    },
    { name: 'demandeePar', type: 'text', label: 'Demandée par', admin: { readOnly: true } },
  ],
}
