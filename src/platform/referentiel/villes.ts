/**
 * Ordre des villes dans une liste nationale (24 déc. 2026, demande de Rad : « des cités mal placées ») : les grandes wilayas d’abord,
 * puis les autres par numéro. Les adresses d’une même wilaya restent ensemble. Codes officiels des wilayas.
 */
export const BIG_CITIES = ['16', '31', '25', '15']
const RANK = [...BIG_CITIES, '9', '19', '23', '6', '13', '5', '35', '42']
export const cityRank = (code: string | number | null | undefined) => {
  const i = RANK.indexOf(String(code ?? ''))
  return i >= 0 ? i : 100 + (Number(code) || 999)
}
/** Tri stable : la pertinence garde son ordre à l’intérieur d’une wilaya. */
export const byCity = <T,>(list: T[], wilaya: (x: T) => string | number | null | undefined): T[] =>
  list.map((x, i) => ({ x, i, r: cityRank(wilaya(x)) })).sort((a, b) => a.r - b.r || a.i - b.i).map((e) => e.x)
