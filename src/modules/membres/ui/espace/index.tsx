'use client'

import { DashShell, type Look } from '@/platform/shell/dashboard/Shell'
import { I } from '@/platform/shell/dashboard/icons'
import { makeT } from '@/platform/shell/dashboard/textCore'
import type { Base } from './types'

export { Home } from './Home'
export { ListView } from './ListView'
export { FavView } from './FavView'
export { Settings } from './Settings'

export type EspacePage = 'apercu' | 'rdv' | 'dem' | 'ann' | 'fav' | 'parametres'

/** Coque du tableau de bord particulier : Aperçu, Rendez-vous, Demandes, Annonces, Favoris (maquette Main). */
export function EspaceShell({ base, active, children }: { base: Base; active: EspacePage; children: React.ReactNode }) {
  const t = makeT(base.text)
  const nav = [
    { key: 'apercu', label: t('Aperçu'), href: '/mon-compte', icon: I.home },
    { key: 'rdv', label: t('Rendez-vous'), href: '/mon-compte/rendez-vous', icon: I.cal, badge: base.badges.rdv },
    { key: 'dem', label: t('Demandes'), href: '/mon-compte/demandes', icon: I.services, badge: base.badges.dem },
    { key: 'ann', label: t('Annonces'), href: '/mon-compte/annonces', icon: I.annonces, badge: base.badges.ann },
    { key: 'fav', label: t('Favoris'), href: '/mon-compte/favoris', icon: I.heart },
  ]
  return (
    <DashShell
      variant="membre"
      nav={nav}
      active={active}
      messages={{ href: base.messagesHref, unread: base.unread }}
      settingsActive={active === 'parametres'}
      avatar={{ initial: base.initial, photo: base.photo, href: '/mon-compte/parametres', label: t('Mon profil') }}
      look={base.espace.prefs.look as Look}
      rail={active !== 'parametres'}
      text={base.text}
    >
      {children}
    </DashShell>
  )
}
