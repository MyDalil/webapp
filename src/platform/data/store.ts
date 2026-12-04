/**
 * Données de référence (4 déc. 2026, règle de Rad : Neon = base de vérité).
 * Les référentiels (communes, en-tête et pied de page, liste des pages, photos de catégories…) vivent dans la
 * collection `reference-data`. Le code garde une copie de secours identique : tant que la base n’a pas répondu,
 * ou si elle échoue, le site sert la copie du code. Rendu strictement identique.
 * Ce fichier n’importe rien (utilisable côté client : il y renvoie toujours la copie de secours).
 */
const cache = new Map<string, unknown>()
let loadedAt = 0

/** Valeur publiée en base si connue, sinon la copie de secours du code. Synchrone, sans requête. */
export function referenceSync<T>(key: string, fallback: T): T {
  return cache.has(key) ? (cache.get(key) as T) : fallback
}

/** Mise à jour du cache (chargement ou publication). Une valeur vide ou d’un autre type est refusée. */
export function setReference(key: string, value: unknown, fallback?: unknown) {
  if (value == null) return
  if (fallback !== undefined && Array.isArray(fallback) !== Array.isArray(value)) return
  cache.set(key, value)
}

export function referencesLoadedAt() {
  return loadedAt
}
export function markReferencesLoaded(at = Date.now()) {
  loadedAt = at
}
/** Tests. */
export function resetReferences() {
  cache.clear()
  loadedAt = 0
}
