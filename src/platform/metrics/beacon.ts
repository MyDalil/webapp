'use client'

import type { MetricKind } from './core'

/**
 * Côté navigateur : envoie un évènement de mesure par `navigator.sendBeacon` (sans cookie, sans donnée personnelle).
 * Ne lève jamais d’erreur : la mesure ne gêne pas la page.
 */
export type BeaconTarget = { collection: string; id: string | number }

export function sendMetric(target: BeaconTarget | null | undefined, kind: MetricKind) {
  if (!target) return
  try {
    const body = JSON.stringify({ c: target.collection, i: String(target.id), k: kind })
    if (navigator.sendBeacon?.('/api/m', new Blob([body], { type: 'application/json' }))) return
    void fetch('/api/m', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } }).catch(() => {})
  } catch {
    /* navigateur sans beacon : ignoré */
  }
}

const GESTES = ['pointerdown', 'pointermove', 'touchstart', 'keydown', 'wheel', 'scroll'] as const

/**
 * Vue comptée au premier geste d’une personne (toucher, souris, clavier, défilement). Un robot déguisé en navigateur ouvre la page
 * sans geste : il ne fausse plus les vues et ne réveille plus la base (24 déc. 2026 : 630 vues de robot par jour).
 * Rend la fonction qui annule l’attente (page quittée).
 */
export function sendViewOnGesture(target: BeaconTarget | null | undefined): () => void {
  if (!target) return () => {}
  const stop = () => GESTES.forEach((g) => window.removeEventListener(g, vue, true))
  function vue(e: Event) {
    if (!e.isTrusted) return
    stop()
    sendViewOnce(target)
  }
  GESTES.forEach((g) => window.addEventListener(g, vue, { capture: true, passive: true }))
  return stop
}

/** Une vue par fiche et par session du navigateur (sessionStorage) ; navigation privée stricte : une vue par chargement. */
function sendViewOnce(target: BeaconTarget | null | undefined) {
  if (!target) return
  const key = `dalil:vu:${target.collection}:${target.id}`
  try {
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
  } catch {
    /* stockage indisponible : on compte quand même cette vue */
  }
  sendMetric(target, 'view')
}
