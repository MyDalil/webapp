import { isTeam } from './accueil'
import { ADMIN_CSS } from './styles'
import { BarreConversationClient } from './BarreConversationClient'

/**
 * Barre de conversation en haut du tableau de bord /admin (5 déc. 2026). Même orchestrateur, même fil de travail
 * que Telegram et l’IA via MCP : une demande commencée sur Telegram continue ici, et l’inverse.
 * Équipe seulement (patron, admin, editor).
 */
export function BarreConversation({ user }: { user?: unknown }) {
  if (!isTeam(user)) return null
  return (
    <section className="ae-conv" aria-label="Demander à DALIL">
      <style dangerouslySetInnerHTML={{ __html: ADMIN_CSS }} />
      <BarreConversationClient />
    </section>
  )
}
