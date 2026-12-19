import { sql, type MigrateDownArgs, type MigrateUpArgs } from '@payloadcms/db-postgres'
import { deferred } from '@/platform/deferredData'
import { splitPlaceName } from '@/platform/referentiel/accents'
import { WILAYAS } from '@/platform/referentiel/catalog'
import { cleanAddress } from '@/modules/annuaire/cleanAddress'

/**
 * Noms et adresses importés présentés proprement (19 déc. 2026, demande de Rad après l’audit Muse), même méthode
 * que `20261119_190000_noms_accents` :
 * - nom : première lettre et nom après « Dr », « Pr », « Me » en majuscule, espaces et guillemets en trop retirés ;
 * - adresse sans information (« anywhere », pays, nom de la ville ou de la wilaya) : vidée.
 * Seules les lignes qui changent sont écrites. Fiche et versions ensemble. Le slug ne change pas (liens gardés).
 * Sauvegarde de la nuit = restauration possible.
 */
export const up = deferred('20261219_100000_noms_adresses_propres', async ({ db }: MigrateUpArgs): Promise<void> => {
  const { rows } = await db.execute(sql`SELECT id, name, address, city, wilaya FROM places`)
  for (const r of rows as Array<{ id: number; name: string | null; address: string | null; city: string | null; wilaya: string | null }>) {
    // Nom en plusieurs langues (« A | B | عربي ») : traité par 20261119_190000_noms_accents, jamais coupé ici.
    const name = r.name && !r.name.includes('|') ? splitPlaceName(r.name).name : r.name
    const wilaya = WILAYAS.find((w) => String(w.code) === String(r.wilaya))?.name
    const address = r.address == null ? null : cleanAddress(r.address, r.city, wilaya)
    if (name === r.name && address === r.address) continue
    await db.execute(sql`UPDATE places SET name = ${name}, address = ${address} WHERE id = ${r.id}`)
    if (name !== r.name) await db.execute(sql`UPDATE search_index SET title = ${name} WHERE type = 'adresse' AND id = ${String(r.id)}`)
    await db.execute(sql`UPDATE _places_v SET version_name = ${name}, version_address = ${address} WHERE parent_id = ${r.id} AND version_name IS NOT DISTINCT FROM ${r.name} AND version_address IS NOT DISTINCT FROM ${r.address}`)
  }
})

export async function down(_: MigrateDownArgs): Promise<void> {}
