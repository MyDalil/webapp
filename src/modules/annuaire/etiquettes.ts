/** Étiquettes des lectures partagées de l’annuaire (`src/platform/lecture.ts`) : une fiche enregistrée ne vide que les listes où elle paraît. */
export const ETIQUETTES = { tout: 'annuaire:tout', compteurs: 'annuaire:compteurs' }

type Perimetre = { sector?: string | null; category?: string | null; wilaya?: string | null; favorite?: boolean | null }
/** L’étiquette la plus précise de la liste : catégorie, sinon rubrique, sinon wilaya. */
export const etiquettesListe = (f: Perimetre): string[] => [f.favorite ? ETIQUETTES.tout : f.category ? `annuaire:c:${f.category}` : f.sector ? `annuaire:s:${f.sector}` : f.wilaya ? `annuaire:w:${f.wilaya}` : ETIQUETTES.tout]

/** Tout ce qu’une fiche peut changer, avant et après son enregistrement. */
export const etiquettesFiche = (...fiches: (Perimetre | null | undefined)[]): string[] => [
  ETIQUETTES.tout,
  ETIQUETTES.compteurs,
  ...fiches.flatMap((p) => (p ? [p.category && `annuaire:c:${p.category}`, p.sector && `annuaire:s:${p.sector}`, p.wilaya && `annuaire:w:${p.wilaya}`] : [])).filter((x): x is string => Boolean(x)),
]
