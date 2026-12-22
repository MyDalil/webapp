'use client'

import { useTx } from '@/platform/ui/text'
import { useEffect, useRef, useState } from 'react'
import Link from '@/platform/ui/Link'

export function openLogin() {
  window.dispatchEvent(new Event('dalil:login'))
}

/**
 * Fenêtre « Connexion » de la maquette, ouverte quand une action demande un compte (Enregistrer…).
 * Elle mène au vrai compte membre et ramène ensuite sur la page en cours.
 */
export function LoginDialog() {
  const tx = useTx()
  const ref = useRef<HTMLDialogElement>(null)
  const [here, setHere] = useState('/')

  useEffect(() => {
    const open = () => {
      setHere(window.location.pathname + window.location.search)
      ref.current?.showModal()
    }
    window.addEventListener('dalil:login', open)
    // Filet central (règle du 25/11/2026) : toute action refusée faute de compte (401), sur n’importe quel formulaire
    // présent ou futur, ouvre cette fenêtre. Les routes de connexion gardent leurs propres messages.
    const base = window.fetch.bind(window)
    window.fetch = async (input, init) => {
      const res = await base(input, init)
      const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
      const url = new URL(input instanceof Request ? input.url : String(input), window.location.href)
      if (res.status === 401 && method !== 'GET' && url.origin === window.location.origin && url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/members/')) open()
      return res
    }
    return () => {
      window.removeEventListener('dalil:login', open)
      window.fetch = base
    }
  }, [])

  const next = encodeURIComponent(here)
  return (
    <dialog
      className="login-dialog"
      ref={ref}
      onClick={(e) => {
        const r = ref.current!.getBoundingClientRect()
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) ref.current?.close()
      }}
    >
      <button className="dialog-close" type="button" aria-label={tx('Fermer')} onClick={() => ref.current?.close()}>
        ×
      </button>
      <div className="dialog-brand">
        <span className="brand-mark">D</span>
        <strong>DALIL</strong>
      </div>
      <p className="eyebrow">{tx('Votre espace personnel')}</p>
      <h2>{tx('Retrouvez ce qui compte pour vous.')}</h2>
      <p>{tx('Enregistrez vos adresses, suivez vos démarches et retrouvez vos contributions.')}</p>
      <Link className="button primary wide" href={`/connexion/particulier?tab=signup&next=${next}`} onClick={() => ref.current?.close()}>
        {tx('Créer mon compte gratuitement')}
      </Link>
      <Link className="button outline wide" href={`/connexion/particulier?next=${next}`} onClick={() => ref.current?.close()}>
        {tx('Se connecter')}
      </Link>
      <button className="text-button" type="button" onClick={() => ref.current?.close()}>
        {tx('Continuer sans compte')}
      </button>
    </dialog>
  )
}
