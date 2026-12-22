import 'server-only'
import type { Payload } from 'payload'
import { after } from 'next/server'
import type { Lang } from '@/platform/i18n'
import { payload as getPayload } from '@/platform/http'
import { sourceHash, TARGET_LANGS, type TargetLang, type TranslationRow } from './core'
import { DASH_TEXT } from './tableaux'

/**
 * Libellés des tableaux de bord (11 déc. 2026) : lignes de la collection `translations` avec `collection` = « interface »,
 * `docId` = « tableaux-de-bord », `field` = le texte français (lisible dans /admin › Traductions), `sourceHash` = son
 * empreinte. Neon d’abord, puis la copie du code (`tableaux.ts`) ; base indisponible : la copie seule (rendu inchangé).
 * Libellé sans traduction dans Neon : traduit par Claude Haiku en arrière-plan (`translateInterface`), comme une fiche
 * à la publication ; la tâche « Traductions manquantes » (`lancer_tache traductions`) fait de même à la demande.
 */
export const UI_COLLECTION = 'interface'
export const UI_DOC = 'tableaux-de-bord'
export const uiLabels = () => Object.keys(DASH_TEXT)
const TTL = 5 * 60_000
const cache = new Map<TargetLang, { at: number; rows: Map<string, string> }>()

export async function interfaceRows(lang: TargetLang, p?: Payload, fresh = false): Promise<Map<string, string>> {
  const hit = cache.get(lang)
  if (!fresh && hit && Date.now() - hit.at < TTL) return hit.rows
  const pl = p ?? (await getPayload())
  const { docs } = await pl.find({ collection: 'translations', where: { and: [{ collection: { equals: UI_COLLECTION } }, { docId: { equals: UI_DOC } }, { lang: { equals: lang } }] }, limit: 5000, depth: 0, overrideAccess: true, pagination: false })
  const rows = new Map((docs as unknown as TranslationRow[]).filter((r) => r.text && r.sourceHash === sourceHash(r.field)).map((r) => [r.field, String(r.text)]))
  cache.set(lang, { at: Date.now(), rows })
  return rows
}

let lastLater = 0
/** Libellés absents de Neon : traduction Haiku lancée après la réponse (une fois toutes les 10 min au plus par instance). */
function translateLaterIfMissing(missing: number) {
  if (!missing || !(process.env.VERCEL || process.env.ANTHROPIC_API_KEY) || Date.now() - lastLater < 10 * 60_000) return
  lastLater = Date.now()
  const run = async () => {
    try {
      const { translateInterface } = await import('./translate')
      await translateInterface(await getPayload(), { budgetMs: 50_000 })
    } catch (e) {
      console.warn(`[traduction] libellés des tableaux de bord : ${(e as Error).message.slice(0, 160)}`)
    }
  }
  try {
    after(run)
  } catch {
    void run()
  }
}

/** Dictionnaire français → langue de la page (vide en français). */
export async function dashText(lang: Lang): Promise<Record<string, string>> {
  if (lang === 'fr') return {}
  const rows = await interfaceRows(lang).catch(() => null)
  const out: Record<string, string> = {}
  let missing = 0
  for (const [fr, v] of Object.entries(DASH_TEXT)) {
    const neon = rows?.get(fr)
    if (!neon) missing++
    const text = neon ?? v[lang]
    if (text) out[fr] = text
  }
  if (rows) translateLaterIfMissing(missing)
  return out
}

/** Vide le cache (après une passe de traduction). */
export const resetDashText = () => cache.clear()
export { TARGET_LANGS }
