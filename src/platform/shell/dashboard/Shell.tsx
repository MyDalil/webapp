'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from '@/platform/ui/Link'
import { RUBRICS } from '../nav'
import { I, RUBRIC, type RubricKey } from './icons'
import { Svg } from './Svg'
import { DashTextProvider } from './text'
import { makeT, type DashText } from './textCore'

export type DashNav = { key: string; label: string; short?: string; href: string; icon: string; badge?: number }
export type Look = 'L' | 'D' | 'A'

/** Toast « Enregistré » des tableaux de bord (Paramètres, Ma fiche). */
export const dbSaved = () => window.dispatchEvent(new Event('dalil:db-saved'))

/** Applique l’apparence choisie (Clair, Sombre, Automatique) au site, comme le bouton soleil/lune de l’en-tête. */
export function applyLook(look: Look) {
  const dark = look === 'D' || (look === 'A' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  const html = document.documentElement
  html.dataset.theme = dark ? 'dark' : 'light'
  html.classList.toggle('dark', dark)
  try {
    if (look === 'A') localStorage.removeItem('dalil-theme')
    else localStorage.setItem('dalil-theme', dark ? 'dark' : 'light')
  } catch {}
}

/** Enregistre l’apparence dans le compte (et sur cet appareil). */
export async function saveLook(look: Look) {
  applyLook(look)
  await fetch('/api/compte/espace', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prefs: { look } }) }).catch(() => null)
}

/**
 * Coque des tableaux de bord (maquettes Main, Mobile, RendezVous, Parametres, ProEspace) : barre du haut à pastilles,
 * badges rouges, messages, paramètres, thème, avatar ; rail des 6 univers (particulier, ordinateur) ; sur mobile,
 * pastilles en grille et dock « Demandez à DALIL » + univers. La barre « Demandez à DALIL » est celle du site.
 */
export function DashShell({
  variant,
  nav,
  active,
  messages,
  settingsActive = false,
  avatar,
  look,
  rail: showRail = true,
  text,
  children,
}: {
  variant: 'membre' | 'pro'
  nav: DashNav[]
  active: string
  messages: { href: string; unread: number }
  settingsActive?: boolean
  avatar: { initial: string; photo?: string | null; href: string; label: string }
  look: Look
  /** Rail des univers (particulier, ordinateur) ; absent des Paramètres, comme la maquette. */
  rail?: boolean
  /** Libellés de la langue de la page (vide en français). */
  text?: DashText | null
  children: React.ReactNode
}) {
  const t = useMemo(() => makeT(text), [text])
  const [dark, setDark] = useState(false)
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    applyLook(look)
    setDark(document.documentElement.dataset.theme === 'dark')
  }, [look])
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined
    const on = () => {
      setSaved(true)
      clearTimeout(t)
      t = setTimeout(() => setSaved(false), 1600)
    }
    window.addEventListener('dalil:db-saved', on)
    return () => {
      window.removeEventListener('dalil:db-saved', on)
      clearTimeout(t)
    }
  }, [])
  const toggle = () => {
    const next = dark ? 'L' : 'D'
    setDark(!dark)
    void saveLook(next)
  }
  const pro = variant === 'pro'
  const rail = RUBRICS.map((r) => ({ key: r.key as RubricKey, href: r.href ?? '/' }))
  const msgLabel = messages.unread ? t(messages.unread > 1 ? 'Messages, {n} non lus' : 'Messages, {n} non lu', { n: messages.unread }) : t('Messages')
  const badge = (n?: number) => (n ? <span className="db-badge" aria-hidden="true">{n > 99 ? '99+' : n}</span> : null)
  const aria = (n: DashNav) => (n.badge && n.key !== active ? t(n.badge > 1 ? '{label}, {n} nouveaux' : '{label}, {n} nouveau', { label: n.label, n: n.badge }) : n.label)
  const themeBtn = (
    <button className="db-round rb" type="button" onClick={toggle} aria-label={dark ? t('Passer en mode clair') : t('Passer en mode sombre')}>
      <Svg d={dark ? I.sun : I.moon} />
    </button>
  )
  return (
    <DashTextProvider text={text}>
    <div className={`db${pro ? ' db-pro' : ''}`}>
      <div className="db-wrap">
        <header className="db-top">
          <div className="db-left">
            {!pro && (
              <button className="db-round rb db-menu" type="button" aria-label={t('Menu du site')} onClick={() => window.dispatchEvent(new Event('dalil:open-menu'))}>
                <Svg d="M4 7h16M4 12h16M4 17h10" width={2} />
              </button>
            )}
            <Link className="db-logo" href={pro ? '/mon-compte' : '/'} aria-label={pro ? t('Mon espace particulier') : t('Accueil DALIL')}>
              <i aria-hidden="true">D</i>DALIL{pro && <b>PRO</b>}
            </Link>
          </div>
          <nav className="db-pills" aria-label={pro ? t('Espace pro') : t('Mon espace')}>
            {nav.map((n) => (
              <Link key={n.key} className="db-pill" href={n.href} aria-current={n.key === active ? 'page' : undefined} aria-label={aria(n)}>
                <Svg d={n.icon} size={15} />
                {n.label}
                {n.key !== active && badge(n.badge)}
              </Link>
            ))}
          </nav>
          <div className="db-actions">
            <Link className={`db-round rb${pro ? ' db-desk' : ''}`} href={messages.href} aria-label={msgLabel}>
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="3" />
                <path d="m4 7 8 6 8-6" />
              </svg>
              {badge(messages.unread)}
            </Link>
            <Link className="db-round rb" href="/mon-compte/parametres" aria-label={t('Paramètres')} aria-current={settingsActive ? 'page' : undefined}>
              <Svg d={I.gear} />
            </Link>
            <span className={pro ? '' : 'db-desk'} style={{ display: 'contents' }}>
              {themeBtn}
            </span>
            <Link className="db-avatar" href={avatar.href} aria-label={avatar.label} title={pro ? avatar.label : undefined}>
              {avatar.photo ? <img src={avatar.photo} alt="" /> : avatar.initial}
            </Link>
          </div>
        </header>
        <nav className="db-mnav" aria-label={pro ? t('Espace pro') : t('Mon espace')}>
          {nav.map((n) => (
            <Link key={n.key} href={n.href} aria-current={n.key === active ? 'page' : undefined} aria-label={aria(n)}>
              <span>
                <Svg d={n.icon} />
                {n.key !== active && badge(n.badge)}
              </span>
              {n.short ?? n.label}
            </Link>
          ))}
        </nav>
        <div className="db-body">
          {!pro && showRail && (
            <nav className="db-rail" aria-label={t('Univers DALIL')}>
              {rail.map((r) => (
                <Link key={r.key} href={r.href} aria-label={t(RUBRIC[r.key].label)} title={t(RUBRIC[r.key].label)}>
                  <Svg d={I[r.key]} size={17} stroke={RUBRIC[r.key].color} />
                </Link>
              ))}
            </nav>
          )}
          <div className="db-main">{children}</div>
        </div>
        <div className="db-askspace" aria-hidden="true" />
      </div>
      {!pro && (
        <div className="db-dock">
          <div className="slot" aria-hidden="true" />
          <nav aria-label={t('Univers DALIL')}>
            {rail.map((r) => (
              <Link key={r.key} href={r.href} aria-label={t(RUBRIC[r.key].label)}>
                <span>
                  <Svg d={I[r.key]} size={17} stroke={RUBRIC[r.key].color} />
                </span>
              </Link>
            ))}
          </nav>
        </div>
      )}
      {saved && (
        <div className="db-toast" role="status">
          <Svg d={I.check} size={15} width={2.6} />
          {t('Enregistré')}
        </div>
      )}
    </div>
    </DashTextProvider>
  )
}
