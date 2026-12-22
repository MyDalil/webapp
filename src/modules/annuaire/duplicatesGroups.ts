/** Fiches d’un même établissement publiées deux fois par la source (22 déc. 2026). Fonction pure, testée. */
export type DupRow = { id: number; slug: string; key: string; lat: number; lng: number; rich: number }

const km = (a: DupRow, b: DupRow) => 111.32 * Math.hypot(a.lat - b.lat, Math.cos((a.lat * Math.PI) / 180) * (a.lng - b.lng))
/** Adresse de page lisible (sans identifiant de la source au bout). */
const readable = (slug: string) => !/[0-9a-f]{8}-[0-9a-f]{4}-|-q\d{5,}$|-\d{6,}$/.test(slug)

/**
 * `key` = même nom, même catégorie, même wilaya, même téléphone. Dans chaque groupe, une seule fiche est gardée : la plus
 * complète, puis celle dont l’adresse de page est lisible, puis la plus ancienne. Les autres sont mises de côté si elles
 * sont à moins de `maxKm` de la fiche gardée ; plus loin, ce peut être une vraie succursale : on n’y touche pas.
 */
export function duplicatesToHide(rows: DupRow[], maxKm: number): { keep: DupRow; drop: DupRow }[] {
  const groups = new Map<string, DupRow[]>()
  for (const r of rows) groups.set(r.key, [...(groups.get(r.key) ?? []), r])
  const out: { keep: DupRow; drop: DupRow }[] = []
  for (const list of groups.values()) {
    if (list.length < 2) continue
    const [keep, ...rest] = [...list].sort((a, b) => b.rich - a.rich || Number(readable(b.slug)) - Number(readable(a.slug)) || a.id - b.id)
    for (const drop of rest) if (km(keep, drop) < maxKm) out.push({ keep, drop })
  }
  return out
}
