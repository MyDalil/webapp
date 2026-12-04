import type { CollectionAfterChangeHook, CollectionConfig } from 'payload'
import { isAdmin, isStaff } from '@/platform/access'
import { setReference } from './store'

/** Publication : le cache de cette instance prend la nouvelle valeur tout de suite ; les autres au prochain chargement (5 min). */
const refresh: CollectionAfterChangeHook = ({ doc }) => {
  const d = doc as { cle?: string; donnees?: unknown; _status?: string }
  if (d.cle && d._status === 'published') setReference(d.cle, d.donnees)
  return doc
}

/**
 * Référentiels de DALIL dans Neon (base de vérité) : une entrée = une clé et ses données (JSON).
 * Clés : communes, contenus.routes, contenus.shell, annuaire.listings, referentiel.photos-sources.
 * Brouillon puis publication (administrateur) ; le code garde une copie de secours identique.
 */
export const ReferenceData: CollectionConfig = {
  slug: 'reference-data',
  labels: { singular: 'Référentiel', plural: 'Référentiels' },
  admin: { group: 'Pilotage', useAsTitle: 'cle', defaultColumns: ['cle', 'libelle', 'updatedAt'], description: 'Données de référence du site (communes, liste des pages, en-tête et pied de page…). Modifier = brouillon ; publier = administrateur.' },
  versions: { drafts: true, maxPerDoc: 20 },
  access: { read: isStaff, create: isAdmin, update: isStaff, delete: isAdmin },
  fields: [
    { name: 'cle', type: 'text', label: 'Clé', required: true, unique: true, index: true },
    { name: 'libelle', type: 'text', label: 'Description' },
    { name: 'donnees', type: 'json', label: 'Données', required: true },
  ],
  hooks: { afterChange: [refresh] },
}
