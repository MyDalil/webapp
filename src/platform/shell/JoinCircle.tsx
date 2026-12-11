'use client'

import { getAccount } from '@/platform/ui/memberHint'
import Link from '@/platform/ui/Link'
import { useEffect, useState } from 'react'
import { shellText } from '../i18n'
import { useLang, usePath } from '../ui/lang'

/** Cercle « Créer mon compte gratuitement » : suit la navigation tant que le visiteur n’a pas de compte. */
export function JoinCircle() {
  const pathname = usePath()
  const t = shellText(useLang())
  const [hidden, setHidden] = useState(false)
  // Mobile : le cercle s’efface quand on descend (lecture) et revient quand on remonte.
  const [away, setAway] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (Math.abs(y - last) < 8) return
      setAway(y > last && y > 120)
      last = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  // Relu à chaque changement de page, comme l’en-tête : après l’inscription (AuthPanel → /mon-compte), le cercle disparaît.
  useEffect(() => {
    getAccount()
      .then((me) => setHidden(Boolean(me.member)))
      .catch(() => {})
  }, [pathname])
  // Fiches détaillées : un seul bouton flottant (l’assistant) ; la bulle d’inscription s’efface.
  const detail = /^\/(adresses|prestataires|missions)\/|^\/praticiens\/[^/]+|^\/annonces\/[^/]+\/[^/]+|^\/guides\/[^/]+/.test(pathname ?? '')
  // Résultats de recherche aussi : la bulle masquait les dernières fiches sur mobile.
  // Tableaux de bord (/mon-compte, /espace-pro) : jamais de cercle d’inscription.
  const dash = /^\/(mon-compte|espace-pro)(\/|$)/.test(pathname ?? '')
  if (hidden || detail || dash || pathname?.startsWith('/connexion') || pathname?.startsWith('/recherche')) return null
  return (
    <Link href="/connexion/particulier?tab=signup" className={`join-circle${away ? ' is-away' : ''}${pathname === '/' ? ' is-home' : ''}`} aria-label={t.joinAria}>
      <span>
        {t.joinA}
        <br />
        {t.joinB}
        <br />
        <small>{t.joinC}</small>
      </span>
    </Link>
  )
}
