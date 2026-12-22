'use client'

import { useTx } from '@/platform/ui/text'
import { clearMemberHint } from '@/platform/ui/memberHint'
import { useLangRouter } from '@/platform/ui/lang'
import { useState } from 'react'

/** Déconnexion, export des données (droit d’accès) et suppression définitive du compte (droit à l’effacement). */
export function AccountActions() {
  const tx = useTx()
  const router = useLangRouter()
  const [busy, setBusy] = useState(false)
  const logout = async () => {
    await fetch('/api/members/logout', { method: 'POST', credentials: 'include' })
    clearMemberHint()
    router.push('/')
    router.refresh()
  }
  const remove = async () => {
    if (!window.confirm(tx('Supprimer définitivement votre compte ? Vos rendez-vous à venir seront annulés et vos données effacées.'))) return
    setBusy(true)
    await fetch('/api/compte', { method: 'DELETE' })
    clearMemberHint()
    router.push('/')
    router.refresh()
  }
  return (
    <div className="account-actions">
      <button className="button outline" onClick={logout}>
        {tx('Se déconnecter')}
      </button>
      <a className="button outline" href="/api/compte/export" download>
        {tx('Télécharger mes données')}
      </a>
      <button className="auth-link danger" disabled={busy} onClick={remove}>
        {tx('Supprimer mon compte')}
      </button>
    </div>
  )
}
