'use client'

import { getAccount } from '@/platform/ui/memberHint'
import Link from '@/platform/ui/Link'
import { useEffect, useState } from 'react'
import { shellText } from '../i18n'
import { useLang, usePath } from '../ui/lang'

/** Lien de fin de page « Créer mon compte gratuitement » : suit la navigation tant que le visiteur n’a pas de compte. */
export function JoinCircle() {
  const pathname = usePath()
  const t = shellText(useLang())
  const [hidden, setHidden] = useState(false)
  // Relu à chaque changement de page, comme l’en-tête : après l’inscription (AuthPanel → /mon-compte), le cercle disparaît.
  useEffect(() => {
    getAccount()
      .then((me) => setHidden(Boolean(me.member)))
      .catch(() => {})
  }, [pathname])
  if (hidden || /^\/(mon-compte|espace-pro|connexion)(\/|$)/.test(pathname)) return null
  return (
    <div className="join-inline">
      <Link href="/connexion/particulier?tab=signup" className="button outline">{t.joinAria}</Link>
    </div>
  )
}
