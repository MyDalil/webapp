import type { CollectionAfterChangeHook, CollectionConfig } from 'payload'
import { isAdmin, isStaff, publishedOrStaff } from '@/platform/access'
import { revalidateLangs } from '@/platform/revalidate'

/** Publication : la page est rafraîchie dans les trois langues (hors contexte Next : rien à faire). */
const refresh: CollectionAfterChangeHook = ({ doc }) => {
  const d = doc as { route?: string; _status?: string }
  if (d.route && d._status === 'published') {
    try {
      revalidateLangs(d.route)
    } catch {
      /* migration ou script : pas de cache à vider */
    }
  }
  return doc
}

/**
 * Textes des pages éditoriales dans Neon (4 déc. 2026, base de vérité). Contenu = arbre de la maquette (`Node[]`),
 * rendu à l'identique. Brouillon puis publication par un administrateur ; le code garde une copie de secours identique
 * (`pages/*.json`), servie si la page n'est pas en base ou si la base ne répond pas.
 */
export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: { singular: 'Page', plural: 'Pages' },
  admin: { group: 'Contenus', useAsTitle: 'route', defaultColumns: ['route', 'titre', 'updatedAt'], description: 'Textes des pages du site. Modifier = brouillon ; publier = administrateur (la page est rafraîchie).' },
  versions: { drafts: true, maxPerDoc: 20 },
  access: { read: publishedOrStaff, create: isAdmin, update: isStaff, delete: isAdmin },
  fields: [
    { name: 'route', type: 'text', label: 'Chemin', required: true, unique: true, index: true, admin: { description: 'Ex. /vivre/sante' } },
    { name: 'titre', type: 'text', label: 'Titre' },
    { name: 'contenu', type: 'json', label: 'Contenu', required: true },
  ],
  hooks: { afterChange: [refresh] },
}
