/**
 * Écoute en direct (23 déc. 2026, demande de Rad : « il a juste besoin du live transcript »). Le micro est lu par la page,
 * la phrase en cours part environ chaque seconde vers `/api/voix`, le texte revient et s’affiche ; la langue est reconnue seule.
 * Une pause fige le début du texte : les envois restent courts, même pour une longue dictée.
 */
const RATE = 16_000
const STEP_MS = 700
/** Fin de phrase d’une recherche : le temps de se reprendre (« non, à Sétif »). */
const SILENCE_MS = 1900
/** Personne ne parle : le micro s’éteint. */
const IDLE_MS = 8000
const PAUSE_MS = 900
const COMMIT_S = 7
const MAX_S = 24
const MAX_TOTAL_MS = 180_000

/** WAV mono 16 bits : le seul format accepté par `/api/voix`. */
export function wav(samples: Int16Array, rate = RATE): ArrayBuffer {
  const b = new ArrayBuffer(44 + samples.length * 2)
  const v = new DataView(b)
  const str = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)))
  str(0, 'RIFF')
  v.setUint32(4, 36 + samples.length * 2, true)
  str(8, 'WAVEfmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, rate, true)
  v.setUint32(28, rate * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  str(36, 'data')
  v.setUint32(40, samples.length * 2, true)
  new Int16Array(b, 44).set(samples)
  return b
}

/** Son du micro (44,1 ou 48 kHz) ramené à 16 kHz : moyenne des échantillons couverts. */
export function to16k(input: Float32Array, from: number): Int16Array {
  const ratio = from / RATE
  const out = new Int16Array(Math.floor(input.length / ratio))
  for (let i = 0; i < out.length; i++) {
    const a = Math.floor(i * ratio)
    const z = Math.min(input.length, Math.max(a + 1, Math.floor((i + 1) * ratio)))
    let sum = 0
    for (let j = a; j < z; j++) sum += input[j]
    out[i] = Math.max(-1, Math.min(1, sum / (z - a))) * 32767
  }
  return out
}

export const liveSupported = () => typeof window !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof AudioContext !== 'undefined'

type Opts = {
  english: boolean
  /** Arrêt seul après un silence (recherche) ; sinon la personne arrête elle-même (long texte). */
  autoStop: boolean
  onLive: (text: string) => void
  onDone: (text: string) => void
  onRefused: () => void
  /** Transcription absente : l’appelant reprend avec le moteur du navigateur. */
  onFallback: () => void
}

export function startLive(o: Opts): { stop: () => void; abort: () => void } {
  let ended = false
  let stream: MediaStream | null = null
  // Créé pendant l’appui sur le micro : sinon l’iPhone le laisse en pause.
  let ctx: AudioContext | null = new AudioContext()
  let node: ScriptProcessorNode | null = null
  let timer = 0
  let chunks: Int16Array[] = []
  let size = 0
  /** Échantillons déjà envoyés, texte figé, texte de la phrase en cours. */
  let sentAt = 0
  let fixed = ''
  let live = ''
  let ticket = ''
  let busy = false
  let closing = false
  let floor = 0.006
  let lastVoice = 0
  let heard = false
  let born = Date.now()

  const text = () => `${fixed} ${live}`.replace(/\s+/g, ' ').trim()
  const release = () => {
    window.clearInterval(timer)
    node?.disconnect()
    stream?.getTracks().forEach((t) => t.stop())
    void ctx?.close().catch(() => {})
    node = null
    stream = null
    ctx = null
  }
  const end = (how: () => void) => {
    if (ended) return
    ended = true
    release()
    how()
  }
  const joined = () => {
    const all = new Int16Array(size)
    let at = 0
    for (const c of chunks) {
      all.set(c, at)
      at += c.length
    }
    return all
  }
  async function send(commit: boolean) {
    busy = true
    const until = size
    sentAt = until
    try {
      const r = await fetch(`/api/voix${o.english ? '?l=en' : ''}`, { method: 'POST', headers: { 'content-type': 'audio/wav', ...(ticket ? { 'x-voix': ticket } : {}) }, body: wav(joined()), signal: AbortSignal.timeout(9000) })
      if (ended) return
      const d = (await r.json().catch(() => ({}))) as { text?: string; ticket?: string }
      if (!r.ok || typeof d.text !== 'string') {
        // Première phrase sans réponse : moteur du navigateur. Plus tard : on garde ce qui est déjà écrit.
        return end(() => (text() ? o.onDone(text()) : o.onFallback()))
      }
      ticket = d.ticket ?? ticket
      live = d.text
      if (commit) {
        fixed = text()
        live = ''
        chunks = chunks.length ? [joined().slice(until)] : []
        size = chunks[0]?.length ?? 0
        sentAt = 0
      }
      o.onLive(text())
    } catch {
      if (!ended) end(() => (text() ? o.onDone(text()) : o.onFallback()))
    } finally {
      busy = false
    }
  }
  function tick() {
    if (ended) return
    const now = Date.now()
    const quiet = now - lastVoice
    if (!heard) return void (now - born > IDLE_MS && end(() => o.onDone('')))
    if (closing || (o.autoStop && quiet > SILENCE_MS) || now - born > MAX_TOTAL_MS) {
      closing = true
      if (busy) return
      // Dernier envoi seulement si du son est arrivé depuis le précédent.
      if (size - sentAt > RATE * 0.25 && lastVoice > lastSent) return void ((lastSent = now), send(false).then(() => end(() => o.onDone(text()))))
      return end(() => o.onDone(text()))
    }
    if (busy || now - lastSent < STEP_MS) return
    const commit = size > RATE * MAX_S || (quiet > PAUSE_MS && size > RATE * COMMIT_S)
    if (!commit && (lastVoice <= lastSent || size - sentAt < RATE * 0.4)) return
    lastSent = now
    void send(commit)
  }
  let lastSent = 0

  navigator.mediaDevices
    .getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    .then((s) => {
      if (ended || !ctx) return s.getTracks().forEach((t) => t.stop())
      stream = s
      void ctx.resume().catch(() => {})
      const rate = ctx.sampleRate
      const src = ctx.createMediaStreamSource(s)
      node = ctx.createScriptProcessor(4096, 1, 1)
      node.onaudioprocess = (e) => {
        if (ended) return
        const input = e.inputBuffer.getChannelData(0)
        let sum = 0
        for (let i = 0; i < input.length; i++) sum += input[i] * input[i]
        const level = Math.sqrt(sum / input.length)
        const voice = level > Math.max(0.01, floor * 2.8)
        // Bruit de fond suivi lentement : une rue ou un café ne passe pas pour une voix.
        if (!voice) floor = floor * 0.95 + level * 0.05
        if (voice) {
          lastVoice = Date.now()
          heard = true
        }
        const c = to16k(input, rate)
        chunks.push(c)
        size += c.length
        // Avant le premier mot : seulement la dernière demi-seconde (début de syllabe).
        while (!heard && size - (chunks[0]?.length ?? 0) > RATE * 0.5) size -= chunks.shift()!.length
      }
      src.connect(node)
      node.connect(ctx.destination)
      born = Date.now()
      timer = window.setInterval(tick, 120)
    })
    .catch((e: Error) => {
      if (ended) return
      if (e.name === 'NotAllowedError' || e.name === 'SecurityError') end(o.onRefused)
      else end(o.onFallback)
    })

  return {
    stop: () => {
      if (!heard || !timer) return end(() => o.onDone(text()))
      closing = true
      // La phrase finale attend au plus une réponse ; ensuite, le texte déjà écrit suffit.
      window.setTimeout(() => end(() => o.onDone(text())), 3000)
    },
    abort: () => end(() => {}),
  }
}
