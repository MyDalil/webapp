'use client'
import { useEffect, useRef, useState } from 'react'

type Link = { text: string; href: string; confirm?: string }
type Msg = { role: 'user' | 'assistant'; text: string; channel?: string; links?: Link[] }

const CHANNEL: Record<string, string> = { telegram: 'Telegram', whatsapp: 'WhatsApp', admin: '/admin', mcp: 'IA (MCP)' }
const ENDPOINT = '/api/equipe/conversation'

/** Préremplit la barre depuis un autre composant (ex. un conseil du tableau de bord). */
export const ASK_EVENT = 'dalil:demander'

function pickMime(): string {
  if (typeof MediaRecorder === 'undefined') return ''
  for (const m of ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus']) if (MediaRecorder.isTypeSupported(m)) return m
  return ''
}

/**
 * Barre de conversation de /admin : écrit (Entrée envoie, Maj+Entrée va à la ligne) et dictée (enregistrement envoyé
 * au serveur, transcription par la passerelle Vercel). Les actions à confirmer s’affichent en boutons : un clic
 * confirme sur place (lien signé, usage unique), comme le bouton Telegram.
 */
export function BarreConversationClient() {
  const [log, setLog] = useState<Msg[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [rec, setRec] = useState(false)
  const [done, setDone] = useState<Record<string, string>>({})
  const recorder = useRef<MediaRecorder | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    fetch(ENDPOINT, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { echanges?: { role: 'user' | 'assistant'; texte: string; canal: string }[] } | null) => {
        if (j?.echanges) setLog(j.echanges.map((e) => ({ role: e.role, text: e.texte, channel: e.canal })))
      })
      .catch(() => {})
    const onAsk = (e: Event) => {
      const t = (e as CustomEvent<string>).detail
      if (typeof t === 'string') {
        setText(t)
        field.current?.focus()
      }
    }
    window.addEventListener(ASK_EVENT, onAsk)
    return () => window.removeEventListener(ASK_EVENT, onAsk)
  }, [])

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight })
  }, [log])

  async function post(body: BodyInit, json: boolean, shown?: string) {
    setBusy(true)
    if (shown) setLog((l) => [...l, { role: 'user', text: shown, channel: 'admin' }])
    try {
      const r = await fetch(ENDPOINT, { method: 'POST', credentials: 'include', body, headers: json ? { 'content-type': 'application/json' } : undefined })
      const j = (await r.json().catch(() => null)) as { entendu?: string | null; messages?: { text: string; links: Link[] }[]; error?: string } | null
      if (j?.entendu) setLog((l) => [...l, { role: 'user', text: j.entendu!, channel: 'admin' }])
      if (j?.messages) setLog((l) => [...l, ...j.messages!.map((m) => ({ role: 'assistant' as const, text: m.text, links: m.links }))])
      else setLog((l) => [...l, { role: 'assistant', text: j?.error ?? 'Erreur, réessayez.' }])
    } catch {
      setLog((l) => [...l, { role: 'assistant', text: 'Erreur réseau, réessayez.' }])
    } finally {
      setBusy(false)
    }
  }

  function send() {
    const t = text.trim()
    if (!t || busy) return
    setText('')
    void post(JSON.stringify({ message: t }), true, t)
  }

  async function toggleMic() {
    if (rec) {
      recorder.current?.stop()
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mime = pickMime()
      const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
      const parts: Blob[] = []
      r.ondataavailable = (e) => e.data.size && parts.push(e.data)
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        setRec(false)
        const blob = new Blob(parts, { type: r.mimeType || mime || 'audio/webm' })
        if (!blob.size) return
        const form = new FormData()
        form.append('audio', blob, 'dictee')
        void post(form, false)
      }
      recorder.current = r
      r.start()
      setRec(true)
    } catch {
      setLog((l) => [...l, { role: 'assistant', text: 'Micro indisponible : autorisez le micro dans le navigateur, ou écrivez.' }])
    }
  }

  async function confirm(link: Link) {
    if (!link.confirm) return
    setDone((d) => ({ ...d, [link.confirm!]: '…' }))
    try {
      const r = await fetch('/api/confirmer', { method: 'POST', credentials: 'include', headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ d: link.confirm }) })
      const j = (await r.json().catch(() => null)) as { text?: string; suites?: { text: string; links: Link[] }[] } | null
      setDone((d) => ({ ...d, [link.confirm!]: r.ok ? 'Fait' : 'Non effectué' }))
      const answer = j?.text ?? (r.status === 401 ? 'Connectez-vous à nouveau.' : r.status === 403 ? 'Confirmation réservée aux comptes patron et admin.' : 'Non effectué.')
      setLog((l) => [...l, { role: 'assistant', text: answer }, ...(j?.suites ?? []).map((s) => ({ role: 'assistant' as const, text: s.text, links: s.links }))])
    } catch {
      setDone((d) => ({ ...d, [link.confirm!]: '' }))
    }
  }

  return (
    <>
      <div className="ae-conv-log" ref={box} aria-live="polite">
        {log.map((m, i) => (
          <div key={i} className={`ae-msg${m.role === 'user' ? ' is-me' : ''}`}>
            {m.role === 'user' && m.channel && m.channel !== 'admin' ? <small>{CHANNEL[m.channel] ?? m.channel}</small> : null}
            {m.text}
            {m.links?.length ? (
              <div className="ae-msg-links">
                {m.links.map((l, k) =>
                  l.confirm ? (
                    <button key={k} type="button" disabled={Boolean(done[l.confirm])} onClick={() => void confirm(l)}>
                      {done[l.confirm] || l.text}
                    </button>
                  ) : (
                    <a key={k} href={l.href} target="_blank" rel="noopener noreferrer">
                      {l.text}
                    </a>
                  ),
                )}
              </div>
            ) : null}
          </div>
        ))}
        {busy ? <div className="ae-msg">…</div> : null}
      </div>
      <form
        className="ae-bar"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <textarea
          aria-label="Demander à DALIL"
          ref={field}
          rows={1}
          value={text}
          placeholder="Demander à DALIL : corriger une fiche, préparer une campagne, noter une dépense…"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
        />
        <button type="button" className={`ae-mic${rec ? ' recording' : ''}`} aria-pressed={rec} aria-label={rec ? 'Arrêter la dictée et envoyer' : 'Dicter'} disabled={busy} onClick={() => void toggleMic()}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="9" y="3" width="6" height="12" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" />
          </svg>
        </button>
        <button type="submit" className="ae-go" aria-label="Envoyer" disabled={busy || !text.trim()}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </form>
      <p className="ae-conv-note">Même fil que Telegram et votre IA. DALIL prépare ; rien n’est publié, envoyé ni payé sans votre clic.</p>
    </>
  )
}
