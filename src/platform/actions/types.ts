/**
 * Contrat commun des actions DALIL (19 nov. 2026).
 * Une action = une fonction métier appelée à l’identique par le site (appel direct), le serveur MCP,
 * Telegram, WhatsApp, l’admin et les tâches planifiées. Ne pas modifier sans accord du responsable du lot B.
 */
export type Lang = 'fr' | 'en' | 'ar'
export type Channel = 'site' | 'mcp' | 'telegram' | 'whatsapp' | 'admin' | 'cron'
export type StaffRole = 'patron' | 'admin' | 'editor' | 'conseiller'

export type Principal =
  | { kind: 'public' }
  | { kind: 'staff'; userId: number; role: StaffRole; name: string }

export type ActionContext = {
  principal: Principal
  channel: Channel
  /** Identifiant unique de l’action, relié au journal d’audit et aux notifications. */
  actionId: string
  lang: Lang
  /** Vrai quand un administrateur a cliqué un bouton signé (Telegram, WhatsApp, lien), ou pour un propriétaire connecté par MCP (god mode, 8 déc. 2026 : son ordre vaut validation). */
  confirmed?: boolean
  /** Vrai quand l’orchestrateur (IA) agit pour le compte, même depuis /admin : écritures en brouillon, comme un canal distant. */
  agent?: boolean
}

export type JsonSchema = Record<string, unknown>

/** public = tout le monde ; staff = patron, admin, editor ; admin = patron, admin (seuls à publier). */
export type ActionAccess = 'public' | 'staff' | 'admin'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ActionDef<I = any, O = any> = {
  /** snake_case, unique, en français : chercher_ecole, voir_fiche, creer_brouillon… */
  name: string
  /** Libellé court en français. */
  title: string
  /** Pour les IA : à quoi sert l’outil et quand l’utiliser. */
  description: string
  module: string
  access: ActionAccess
  readOnly: boolean
  /** JSON Schema de l’entrée (type: 'object'). */
  input: JsonSchema
  run: (input: I, ctx: ActionContext) => Promise<O>
}

/** Règle commune : une écriture venant d’une IA, de Telegram, de WhatsApp ou d’un import crée un brouillon, jamais une publication. */
export const DRAFT_ONLY_CHANNELS: readonly Channel[] = ['mcp', 'telegram', 'whatsapp', 'cron']

/**
 * Actions critiques (8 déc. 2026, choix de Rad) : effet extérieur ou irréversible. En god mode MCP, elles restent
 * marquées destructives : le client IA (Claude, ChatGPT…) demande « Autoriser » à l’humain avant l’appel.
 * Protection contre un ordre caché dans un contenu de tiers (injection de prompt).
 */
export const CRITICAL_ACTIONS: readonly string[] = [
  'envoyer_newsletter', 'valider_campagne', // newsletter
  'publier_canal', // canal Telegram (≈ 7 900 membres)
  'valider_paiement', // paiement
  'retirer_compte_equipe', // retirer un compte
  'modifier_compte_equipe', 'creer_compte_equipe', // changer un rôle (créer un compte = donner un rôle)
  'arreter_le_site', // arrêt du site
  'lancer_developpement', 'reprendre_demande_dev', // issue publique et autorisation d’un travail de code
]
