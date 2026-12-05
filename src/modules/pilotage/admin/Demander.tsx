'use client'
import { ASK_EVENT } from '@/platform/shell/admin/BarreConversationClient'

/** Remplit la barre de conversation de /admin avec la demande du conseil (rien n’est envoyé sans l’équipe). */
export function Demander({ prompt }: { prompt: string }) {
  return (
    <button
      type="button"
      className="ae-ask"
      onClick={() => {
        window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: prompt }))
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }}
    >
      Demander à DALIL
    </button>
  )
}
