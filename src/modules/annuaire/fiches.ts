/**
 * Fiches pilotées par l’équipe (adresses, praticiens, prestataires, annonces, démarches, consulats) : champ de statut,
 * valeurs « publié » et « refusé », note interne, champ du nom, corbeille et chemin public.
 */
export const FICHES = {
  places: { field: '_status', publish: 'published', reject: 'draft', note: 'internalNote', title: 'name', trash: true, path: (d: Record<string, unknown>) => `/adresses/${d.slug}` },
  practitioners: { field: 'status', publish: 'published', reject: 'suspended', note: 'internalNote', title: 'name', trash: true, path: (d: Record<string, unknown>) => `/praticiens/${d.slug}` },
  providers: { field: 'status', publish: 'published', reject: 'suspended', note: 'internalNote', title: 'displayName', trash: true, path: (d: Record<string, unknown>) => `/prestataires/${d.slug}` },
  classifieds: { field: 'status', publish: 'published', reject: 'rejected', note: null, title: 'title', trash: false, path: (d: Record<string, unknown>) => `/annonces/${d.category}/${d.slug}` },
  procedures: { field: 'status', publish: 'published', reject: 'draft', note: null, title: 'title', trash: false, path: (d: Record<string, unknown>) => `/demarches/${d.slug}` },
  representations: { field: 'status', publish: 'published', reject: 'draft', note: null, title: 'name', trash: false, path: (d: Record<string, unknown>) => `/demarches/consulats#${d.slug}` },
} as const
export type Fiche = keyof typeof FICHES
export const ficheInput = { type: 'string', enum: Object.keys(FICHES), description: 'places (adresses), practitioners (praticiens), providers (prestataires), classifieds (annonces), procedures (démarches), representations (consulats).' }
