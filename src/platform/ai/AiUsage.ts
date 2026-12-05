import type { CollectionConfig } from 'payload'
import { isAdmin, isStaff } from '@/platform/access'

/** Journal de consommation de l’IA (une ligne par appel) : compteur pour l’équipe, quotas et plafond mensuel. */
export const AiUsage: CollectionConfig = {
  slug: 'ai-usage',
  labels: { singular: 'Appel IA', plural: 'Consommation IA' },
  admin: {
    group: 'Pilotage',
    defaultColumns: ['createdAt', 'feature', 'member', 'inputTokens', 'outputTokens', 'costMicros'],
    description: 'Coût au tarif du modèle appelé (Haiku 5.5 : 0,10 $ / 0,50 $ par million de jetons ; Sonnet 5.5 : 2 $ / 10 $ ; voix Whisper : 0,006 $ par minute). Coût en millionièmes de dollar (1 000 000 = 1 $). Plafond mensuel 30 $ (AI_MONTHLY_BUDGET_USD), quota membre AI_DAILY_QUOTA.',
  },
  access: { read: isStaff, create: () => false, update: () => false, delete: isAdmin },
  fields: [
    { type: 'row', fields: [{ name: 'feature', type: 'select', required: true, label: 'Usage', options: [{ label: 'Reformulation', value: 'reformulate' }, { label: 'Compréhension d’une demande', value: 'understand' }, { label: 'Agent IA', value: 'agent' }, { label: 'Traduction', value: 'translate' }, { label: 'Texte alternatif', value: 'alt-text' }, { label: 'Canal (Telegram, WhatsApp)', value: 'channel' }, { label: 'Voix (transcription)', value: 'voice' }] }, { name: 'member', type: 'relationship', relationTo: 'members', label: 'Compte', index: true }] },
    { type: 'row', fields: [{ name: 'inputTokens', type: 'number', label: 'Jetons entrée' }, { name: 'outputTokens', type: 'number', label: 'Jetons sortie' }, { name: 'costMicros', type: 'number', label: 'Coût (µ$)' }, { name: 'model', type: 'text', label: 'Modèle' }] },
  ],
}
