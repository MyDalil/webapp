'use client'

import { useDocumentInfo, useFormFields } from '@payloadcms/ui'

/**
 * Gestes d’un signalement dans /admin — les mêmes que sur Telegram et dans les IA : voir le brouillon de la fiche,
 * publier la correction, envoyer la réponse. Chaque geste ouvre la page de confirmation signée (/api/confirmer),
 * qui exécute la même action du registre (garde d’usage unique, envoi unique, comptes patron et admin).
 */
export function SignalementActions() {
  const { id } = useDocumentInfo()
  const place = useFormFields(([f]) => f.place?.value) as number | { id: number } | null | undefined
  const statut = useFormFields(([f]) => f.statut?.value) as string | undefined
  const placeId = typeof place === 'object' && place ? place.id : place
  if (!id) return null
  const link = (geste: string) => `/api/confirmer?signalement=${id}&geste=${geste}`
  return (
    <p style={{ margin: '0 0 24px', fontSize: 14, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
      {placeId ? <a href={`/admin/collections/places/${placeId}`}>Voir la fiche et son brouillon</a> : null}
      {statut === 'brouillon' ? <a href={link('publier')}>Publier la correction</a> : null}
      {statut === 'publie' ? <a href={link('envoyer')}>Envoyer la réponse</a> : null}
    </p>
  )
}
