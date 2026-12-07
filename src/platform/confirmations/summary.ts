/** Résumé lisible d’une entrée d’action, pour le message de confirmation (pas de JSON, 200 caractères au plus). Testé. */
export function inputSummary(input: Record<string, unknown>): string {
  const parts = Object.entries(input)
    .filter(([k, v]) => k !== 'confirmer' && v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k} : ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
  const s = parts.join(' · ')
  return s.length > 200 ? `${s.slice(0, 199)}…` : s
}
