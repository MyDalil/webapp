'use client'
import { useEffect, useRef, useState } from 'react'
import type { OAuthConnection } from '@/platform/oauth/connections'

const ENDPOINT = '/api/equipe/acces-mcp'
const date = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' })

/** Requête seulement à l’ouverture. Aucun jeton ni secret de l’application ne transite ici. */
export function ConnexionsIA() {
  const panel = useRef<HTMLDetailsElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const [list, setList] = useState<OAuthConnection[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    function open() {
      if (location.hash === '#acces-mcp' && panel.current) {
        panel.current.open = true
        panel.current.scrollIntoView({ block: 'start' })
      }
    }
    open()
    window.addEventListener('hashchange', open)
    return () => window.removeEventListener('hashchange', open)
  }, [])

  useEffect(() => {
    if (selected !== null) cancel.current?.focus()
  }, [selected])

  async function update(id?: number) {
    if (busy) return
    setBusy(true)
    setError('')
    setMessage(id ? 'Déconnexion en cours…' : 'Chargement des connexions…')
    setSelected(null)
    try {
      const response = await fetch(ENDPOINT, id ? {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, confirmed: true }),
      } : { cache: 'no-store' })
      const data = await response.json()
      if (!response.ok) {
        setError(data.error || 'Impossible de vérifier vos accès. Actualisez la liste.')
        setMessage('')
      } else if (id) {
        setList((rows) => rows.filter((row) => row.id !== id))
        setMessage(`Connexion n° ${id} coupée.`)
      } else {
        setList(data)
        setMessage('')
      }
    } catch {
      setError('Impossible de vérifier vos accès. Actualisez la liste.')
      setMessage('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <details className="ae-card ae-access" id="acces-mcp" ref={panel} onToggle={(e) => {
      if (e.currentTarget.open) void update()
      else setSelected(null)
    }}>
      <summary className="ae-act" data-picto="acces">Mes connexions IA</summary>
      <div className="ct-row">
        <p>Reliez ChatGPT, Codex ou Claude Code à votre compte. Sur Telegram, envoyez <strong>/acces</strong> en privé.</p>
        <div className="vl-act">
          <a className="vl-btn is-secondary" href="/api/mcp/admin" target="_blank" rel="noopener noreferrer">Connecter une IA<span className="ct-sr"> (nouvel onglet)</span></a>
          <button type="button" className="vl-btn is-secondary" disabled={busy} onClick={() => update()}>Actualiser</button>
        </div>
      </div>
      <div role="status">{message}</div>
      {error ? <p role="alert">{error}</p> : list.length ? (
        <ul className="ct-list" aria-label="Connexions actives">
          {list.map((c) => (
            <li key={c.id} className="ct-row">
              <div>
                <b><bdi>{c.client}</bdi> · n° {c.id}</b>
                <p>{c.rights}</p>
                <small>Dernière utilisation le {date.format(new Date(c.lastUsedAt))} · Expire le {date.format(new Date(c.expiresAt))}</small>
              </div>
              {selected === c.id ? (
                <div className="vl-act" role="group" aria-label={`Confirmer pour la connexion n° ${c.id}`}
                  onKeyDown={(e) => { if (e.key === 'Escape') setSelected(null) }}>
                  <p role="status">Couper cet accès ? Cette application devra se reconnecter.</p>
                  <button type="button" className="vl-btn is-secondary" ref={cancel} onClick={() => setSelected(null)}>Annuler</button>
                  <button type="button" className="vl-btn is-danger" onClick={() => update(c.id)}>Confirmer la coupure</button>
                </div>
              ) : (
                <button type="button" className="vl-btn is-secondary" aria-label={`Couper l’accès n° ${c.id} de ${c.client}`} disabled={busy}
                  onClick={() => { setMessage(''); setSelected(c.id) }}>Couper l’accès</button>
              )}
            </li>
          ))}
        </ul>
      ) : !busy && <p>Aucune connexion IA enregistrée.</p>}
      <small>Les anciennes connexions OAuth apparaissent à leur prochaine utilisation. Les clés API se gèrent séparément.</small>
    </details>
  )
}
