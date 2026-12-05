/** Lien d’itinéraire Google Maps (ouvre l’app sur téléphone) : position exacte si connue, sinon nom + adresse + ville. */
export function directionsUrl(p: { titre?: string | null; adresse?: string | null; ville?: string | null; position?: { lat: number; lng: number } | null }): string | null {
  const dest = p.position ? `${p.position.lat},${p.position.lng}` : [p.titre, p.adresse, p.ville].filter(Boolean).join(', ')
  if (!dest) return null
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.position ? dest : `${dest}, Algérie`)}`
}
