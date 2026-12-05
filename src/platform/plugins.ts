/**
 * Extras débranchables de DALIL. Variable `DALIL_PLUGINS` : liste séparée par des virgules.
 * Absente : `communication`. Vide (`DALIL_PLUGINS=`) : aucun extra.
 * - communication : publications du canal à échéance dans la tâche quotidienne.
 * 5 déc. 2026 : extras `agents` (équipe de 8 agents) et `cockpit` supprimés avec leur code (décision de Rad).
 */
export const PLUGINS = ['communication'] as const
export type PluginName = (typeof PLUGINS)[number]

const DEFAULT: readonly PluginName[] = ['communication']

/** Lit la liste (insensible à la casse et aux espaces) ; les noms inconnus sont ignorés. */
export function parsePlugins(raw: string | undefined): Set<PluginName> {
  if (raw === undefined) return new Set(DEFAULT)
  const known = new Set<string>(PLUGINS)
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s): s is PluginName => known.has(s)),
  )
}

export function pluginEnabled(name: PluginName, raw: string | undefined = process.env.DALIL_PLUGINS): boolean {
  return parsePlugins(raw).has(name)
}
