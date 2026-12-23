'use client'

import { liveSupported, startLive } from './voixDirecte'

/**
 * Dictée : interface unique pour tout le site. Moteur principal (23 déc. 2026) : transcription en direct, langue reconnue
 * seule (`voixDirecte.ts`, `/api/voix`). Repli gratuit : la reconnaissance vocale du navigateur, dans la langue de la page.
 * Aucun choix de langue n’est montré (demande de Rad).
 */
type SpeechLang = 'fr-FR' | 'ar-DZ' | 'en-US'

type Result = { isFinal: boolean; 0: { transcript: string } }
type Rec = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: (e: { resultIndex: number; results: ArrayLike<Result> }) => void
  onerror: (e: { error: string }) => void
  onend: () => void
  start: () => void
  stop: () => void
}
const ctor = () => {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }
  return w.SpeechRecognition || w.webkitSpeechRecognition || null
}

export const dictationSupported = () => liveSupported() || Boolean(ctor())

const pageLang = (): SpeechLang => {
  const l = typeof document !== 'undefined' ? document.documentElement.lang : ''
  return l.startsWith('ar') ? 'ar-DZ' : l.startsWith('en') ? 'en-US' : 'fr-FR'
}

export type Dictation = { stop: () => void }
type Options = { autoStop?: boolean; onLive: (text: string) => void; onDone: (text: string) => void; onError: (message: string) => void }

/** Transcription en direct sans réponse : le moteur du navigateur est pris d’office pendant ce délai. */
const PAUSE_KEY = 'dalil-voix-repli'
const PAUSE_MS = 10 * 60_000
const paused = () => {
  try {
    return Date.now() - Number(sessionStorage.getItem(PAUSE_KEY) ?? 0) < PAUSE_MS
  } catch {
    return false
  }
}
const REFUSED = 'Micro refusé : autorisez-le dans les réglages du navigateur.'

/** Démarre une dictée : texte en direct pendant qu’on parle, texte final à l’arrêt (ou après un silence, `autoStop`). */
export function startDictation(o: Options): Dictation | null {
  if (!liveSupported() || (paused() && ctor())) return startBrowser(o)
  let current: Dictation | null = null
  let stopped = false
  const live = startLive({
    english: pageLang() === 'en-US',
    autoStop: Boolean(o.autoStop),
    onLive: o.onLive,
    onDone: o.onDone,
    onRefused: () => (o.onError(REFUSED), o.onDone('')),
    onFallback: () => {
      try {
        sessionStorage.setItem(PAUSE_KEY, String(Date.now()))
      } catch {}
      if (stopped) return o.onDone('')
      current = startBrowser(o)
      if (!current) o.onDone('')
    },
  })
  return {
    stop: () => {
      stopped = true
      if (current) current.stop()
      else live.stop()
    },
  }
}

/** Fin d’une recherche avec le moteur du navigateur : aucun mot nouveau pendant ce temps. */
const BROWSER_SILENCE_MS = 2500

function startBrowser(o: Options): Dictation | null {
  const C = ctor()
  if (!C) {
    o.onError('Dictée indisponible sur ce navigateur : essayez Chrome, Edge ou Safari.')
    return null
  }
  const rec = new C()
  rec.lang = pageLang()
  rec.continuous = true
  rec.interimResults = true
  let text = ''
  let ended = false
  let guard = 0
  let silence = 0
  let retry = false
  // Fin unique : l’arrêt manuel, la fin du navigateur ou l’échec rendent le texte une seule fois.
  const finish = () => {
    if (ended) return
    ended = true
    window.clearTimeout(guard)
    window.clearTimeout(silence)
    o.onDone(text.trim())
  }
  rec.onresult = (e) => {
    // Dictée finie : un résultat tardif ne compte plus.
    if (ended) return
    // Liste relue en entier : Safari (iPhone) renvoie des résultats cumulés, sinon les phrases se répètent.
    let finals = ''
    let live = ''
    for (let i = 0; i < e.results.length; i++) {
      const r = e.results[i]
      if (r.isFinal) finals = `${finals} ${r[0].transcript}`
      else live = `${live} ${r[0].transcript}`
    }
    text = `${finals} ${live}`.replace(/\s+/g, ' ').trim()
    o.onLive(text)
    window.clearTimeout(silence)
    if (o.autoStop) silence = window.setTimeout(stop, BROWSER_SILENCE_MS)
  }
  rec.onerror = (e) => {
    // Téléphone sans l’arabe d’Algérie : on reprend une fois avec l’arabe général.
    if (e.error === 'language-not-supported' && rec.lang === 'ar-DZ') return void (retry = true)
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') o.onError(REFUSED)
    else if (e.error !== 'no-speech' && e.error !== 'aborted') o.onError('La dictée s’est interrompue. Réessayez.')
  }
  rec.onend = () => {
    if (!retry || ended) return finish()
    retry = false
    rec.lang = 'ar-SA'
    try {
      rec.start()
    } catch {
      finish()
    }
  }
  try {
    rec.start()
  } catch {
    o.onError('Micro indisponible.')
    return null
  }
  function stop() {
    if (ended) return
    try {
      rec.stop()
    } catch {}
    // Certains navigateurs (iPhone) ne signalent pas la fin : on termine nous-mêmes après 800 ms.
    guard = window.setTimeout(() => {
      try {
        ;(rec as unknown as { abort?: () => void }).abort?.()
      } catch {}
      finish()
    }, 800)
  }
  return { stop }
}
