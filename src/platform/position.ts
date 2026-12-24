/** Position donnée par le navigateur (« Autour de moi ») : arrondie à 100 m environ, lue le temps d’une demande, jamais enregistrée. */
export type Point = { lat: number; lng: number }

/** `pos=lat,lng` : accepté seulement en Algérie. */
export function positionOf(v?: string | null): Point | null {
  const m = /^(-?\d{1,2}(?:\.\d{1,5})?),(-?\d{1,2}(?:\.\d{1,5})?)$/.exec(v ?? '')
  if (!m) return null
  const lat = Number(m[1])
  const lng = Number(m[2])
  return lat >= 18 && lat <= 38 && lng >= -9 && lng <= 12.5 ? { lat, lng } : null
}

/** Position arrondie à ~100 m : ce qui part au serveur. */
export const positionParam = (lat: number, lng: number) => `${lat.toFixed(3)},${lng.toFixed(3)}`

/** Distance à vol d’oiseau en km (suffisante à l’échelle d’une ville). */
export const kmBetween = (a: Point, b: Point) => 111.32 * Math.hypot(a.lat - b.lat, Math.cos((a.lat * Math.PI) / 180) * (a.lng - b.lng))

/** « 350 m », « 2,4 km ». */
export const distanceLabel = (km: number) => (km < 1 ? `${Math.max(50, Math.round(km * 20) * 50)} m` : `${km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`)
