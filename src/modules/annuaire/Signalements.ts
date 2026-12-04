import type { CollectionAfterChangeHook, CollectionConfig } from 'payload'
import { isAdmin, isStaff } from '@/platform/access'
import { confirmRef, signCallback } from '@/platform/telegram/callback'

/**
 * Signalements d’erreur sur une fiche (4 déc. 2026). Un signalement = la fiche, les champs changés (ancienne →
 * nouvelle valeur), le texte reçu, la réponse proposée et son envoi unique. Les mêmes gestes existent sur
 * Telegram, dans les IA (MCP) et ici : publier la correction, envoyer la réponse (liens signés, voir l’en-tête).
 * Une valeur retirée par un signalement publié est bloquée à l’import (`importPlaces`).
 */
export const STATUTS = [
  { label: 'Correction en brouillon', value: 'brouillon' },
  { label: 'Correction publiée', value: 'publie' },
  { label: 'Réponse envoyée', value: 'repondu' },
  { label: 'Rejeté', value: 'rejete' },
] as const

export const Signalements: CollectionConfig = {
  slug: 'signalements',
  labels: { singular: 'Signalement', plural: 'Signalements' },
  admin: {
    group: 'Annuaire',
    useAsTitle: 'resume',
    defaultColumns: ['resume', 'statut', 'emailSignaleur', 'canal', 'updatedAt'],
    description: 'Erreurs signalées sur une fiche : correction ciblée, publication, réponse au signaleur. Mêmes gestes que sur Telegram.',
  },
  defaultSort: '-updatedAt',
  access: { read: isStaff, create: isStaff, update: isStaff, delete: isAdmin },
  fields: [
    { name: 'actions', type: 'ui', admin: { components: { Field: '@/modules/annuaire/admin/SignalementActions#SignalementActions' } } },
    { name: 'resume', type: 'text', label: 'Résumé', admin: { readOnly: true } },
    { name: 'place', type: 'relationship', relationTo: 'places', required: true, index: true, label: 'Fiche' },
    { name: 'statut', type: 'select', label: 'État', required: true, defaultValue: 'brouillon', index: true, options: STATUTS.map((s) => ({ ...s })) },
    {
      name: 'champs',
      type: 'array',
      label: 'Champs corrigés',
      admin: { readOnly: true },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'champ', type: 'text', label: 'Champ' },
            { name: 'ancienneValeur', type: 'text', label: 'Ancienne valeur (bloquée à l’import)' },
            { name: 'nouvelleValeur', type: 'text', label: 'Nouvelle valeur (vide = supprimée)' },
          ],
        },
      ],
    },
    { name: 'texte', type: 'textarea', label: 'Signalement reçu' },
    { name: 'emailSignaleur', type: 'email', label: 'Email du signaleur' },
    { name: 'reponse', type: 'textarea', label: 'Réponse proposée', admin: { description: 'Modifiable avant l’envoi. Envoyée une seule fois depuis salam@mydalil.com.' } },
    { type: 'row', fields: [{ name: 'reponseEnvoyeeAt', type: 'date', label: 'Réponse envoyée le', admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } }, { name: 'canal', type: 'text', label: 'Reçu par', admin: { readOnly: true } }] },
    { name: 'traitePar', type: 'relationship', relationTo: 'users', label: 'Traité par', admin: { readOnly: true } },
  ],
}

type Row = { id: number; statut?: string; emailSignaleur?: string | null; reponse?: string | null; reponseEnvoyeeAt?: string | null; resume?: string | null }

/**
 * Publication d’une fiche (admin, action, lien signé) : ses signalements en brouillon passent « Correction publiée ».
 * Publication depuis /admin (hors Telegram et WhatsApp, qui répondent déjà) : l’équipe reçoit la réponse proposée
 * et le bouton « Envoyer la réponse ». Ne bloque jamais l’enregistrement de la fiche.
 */
export const markReportsPublished: CollectionAfterChangeHook = async ({ doc, req }) => {
  if (doc?._status !== 'published' || req.context?.technicalUpdate || req.context?.skipAudit) return doc
  try {
    const r = await req.payload.find({ collection: 'signalements' as never, where: { and: [{ place: { equals: doc.id } }, { statut: { equals: 'brouillon' } }] } as never, limit: 5, depth: 0, overrideAccess: true, req })
    for (const s of r.docs as unknown as Row[]) {
      await req.payload.update({ collection: 'signalements' as never, id: s.id, data: { statut: 'publie' } as never, depth: 0, overrideAccess: true, req })
      const channel = String(req.context?.channel ?? '')
      if (channel === 'telegram' || channel === 'whatsapp') continue
      const ref = confirmRef('envoyer_reponse_signalement', { id: s.id })
      const data = ref && s.emailSignaleur ? signCallback('x', ref) : null
      // Import différé : `notify` est réservé au serveur Next (la CLI Payload charge cette collection).
      const { notifyStaff } = await import('@/platform/telegram/notify')
      await notifyStaff(`Correction publiée : ${s.resume ?? doc.name}\n\nRéponse proposée${s.emailSignaleur ? ` (à ${s.emailSignaleur})` : ' — adresse du signaleur manquante'} :\n\n${s.reponse ?? ''}`, data ? { buttons: [[{ text: 'Envoyer la réponse', data }]] } : undefined)
    }
  } catch {
    // Signalements indisponibles (table absente avant migration…) : la fiche est enregistrée quand même.
  }
  return doc
}
