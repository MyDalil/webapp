'use client'

import { useTx } from '@/platform/ui/text'
import { useEffect, useState, type FormEvent } from 'react'
import Link from '@/platform/ui/Link'
import { SmartText } from '@/platform/ui/SmartText'
import { hasMemberHint } from '@/platform/ui/memberHint'
import { usePath } from '@/platform/ui/lang'

type Msg = { id: number; mine: boolean; body: string; at: string }
const fmt = (iso: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Algiers' }).format(new Date(iso))

/**
 * Messagerie d’un établissement inscrit (activée dans son espace pro) : le membre écrit depuis la fiche, la conversation
 * continue dans les deux tableaux de bord. Mêmes éléments que la messagerie des annonces ; les échanges restent dans DALIL.
 */
export function FicheChat({ id, name }: { id: number; name: string }) {
  const tx = useTx()
  const path = usePath()
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [msgs, setMsgs] = useState<Msg[] | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const url = `/api/fiches/messages?c=places&id=${id}`
  useEffect(() => {
    const on = hasMemberHint()
    setSignedIn(on)
    if (!on) return
    fetch(url, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { messages: [] }))
      .then((d) => setMsgs(d.messages ?? []))
      .catch(() => setMsgs([]))
  }, [url])
  const send = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ body: text }) }).catch(() => null)
    const d = r ? await r.json().catch(() => ({})) : {}
    setBusy(false)
    if (!r?.ok) return setError(d.error ?? tx('Envoi impossible.'))
    setMsgs((m) => [...(m ?? []), { id: d.id, mine: true, body: text, at: new Date().toISOString() }])
    setText('')
  }
  if (signedIn === null) return null
  if (!signedIn)
    return (
      <section className="account-block chat" id="contact">
        <h2>{tx('Contacter')}{' '}{name}</h2>
        <p className="muted-line">{tx('Les échanges passent par la messagerie DALIL. Connectez-vous pour écrire.')}</p>
        <Link className="button primary" href={`/connexion/particulier?next=${encodeURIComponent(path)}`}>
          {tx('Se connecter pour écrire')}
        </Link>
      </section>
    )
  return (
    <section className="account-block chat" id="contact">
      <h2>{tx('Contacter')}{' '}{name}</h2>
      <div className="chat-log" aria-live="polite">
        {(msgs ?? []).map((x) => (
          <div key={x.id} className={`chat-msg ${x.mine ? 'is-mine' : ''}`}>
            <p>{x.body}</p>
            <time>{fmt(x.at)}</time>
          </div>
        ))}
      </div>
      <form className="chat-form" onSubmit={send}>
        <SmartText multiline sentence value={text} onChange={setText} maxLength={2000} rows={2} placeholder={tx('Votre message…')} ariaLabel={tx('Votre message')} />
        <button className="button primary" disabled={busy || !text.trim()}>
          {tx('Envoyer')}
        </button>
      </form>
      {error && <p className="auth-msg error">{error}</p>}
    </section>
  )
}
