'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { contentQuery, matchTargets, searchesContent, type ContentSource, type NavTarget } from './adminSearch'

type Hit = { key: string; label: string; meta: string; href: string; section: string }

const CSS = `
.ar{position:relative;width:min(320px,42vw)}
.ar-box{position:relative;display:flex;align-items:center}
.ar-box svg{position:absolute;inset-inline-start:10px;width:16px;height:16px;color:var(--theme-elevation-500);pointer-events:none}
.ar-in{width:100%;height:34px;padding:0 52px 0 32px;border:1px solid var(--theme-elevation-150);border-radius:var(--style-radius-m,8px);background:var(--theme-elevation-0);color:var(--theme-text);font:inherit;font-size:.88rem}
.ar-in::placeholder{color:var(--theme-elevation-500)}
.ar-in::-webkit-search-cancel-button{display:none}
.ar-in:focus{outline:none;border-color:var(--theme-elevation-400);box-shadow:0 0 0 3px var(--theme-elevation-100)}
.ar-k{position:absolute;inset-inline-end:8px;padding:1px 6px;border:1px solid var(--theme-elevation-150);border-radius:4px;font:inherit;font-size:.7rem;color:var(--theme-elevation-500);pointer-events:none}
.ar-res{position:absolute;inset-inline-end:0;top:calc(100% + 6px);z-index:100;width:min(400px,92vw);margin:0;padding:6px;list-style:none;display:grid;gap:1px;max-height:min(70vh,520px);overflow:auto;border:1px solid var(--theme-elevation-150);border-radius:var(--style-radius-m,8px);background:var(--theme-elevation-0);box-shadow:0 12px 32px rgba(0,0,0,.12)}
.ar-sec{padding:8px 8px 2px;font-size:.7rem;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--theme-elevation-500)}
.ar-hit{display:grid;gap:1px;padding:7px 8px;border-radius:6px;color:var(--theme-text);text-decoration:none;cursor:pointer}
.ar-hit b{font-weight:500;font-size:.9rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ar-hit small{font-size:.76rem;color:var(--theme-elevation-500)}
.ar-hit[aria-selected=true],.ar-hit:hover{background:var(--theme-elevation-100)}
.ar-empty{padding:8px;font-size:.84rem;color:var(--theme-elevation-500)}
@media (max-width:768px){.ar{width:44vw}.ar-k{display:none}.ar-in{padding-inline-end:10px}.ar-res{position:fixed;inset-inline:8px;top:56px;width:auto}}
`

/** Barre de recherche de /admin : écrans (instantané) et fiches (API Payload, 200 ms après la frappe). Clavier : ⌘K/Ctrl+K, ↑ ↓, Entrée, Échap. */
export function RechercheAdminClient({ targets, sources }: { targets: NavTarget[]; sources: ContentSource[] }) {
  const router = useRouter()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [q, setQ] = useState('')
  const [docs, setDocs] = useState<Hit[]>([])
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)
  const [mac, setMac] = useState(true)
  const [focus, setFocus] = useState(false)

  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.userAgent)), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!searchesContent(q)) {
      setDocs([])
      setLoading(false)
      return
    }
    const ctrl = new AbortController()
    setLoading(true)
    const timer = setTimeout(async () => {
      const lists = await Promise.all(
        sources.map(async (s) => {
          try {
            const r = await fetch(contentQuery(s, q), { credentials: 'include', signal: ctrl.signal })
            if (!r.ok) return []
            const data = (await r.json()) as { docs?: Record<string, unknown>[] }
            return (data.docs ?? []).map((d) => ({ key: `${s.slug}-${d.id}`, label: String(d[s.titleField] ?? d.id), meta: s.label, href: `/admin/collections/${s.slug}/${d.id}`, section: 'Fiches' }))
          } catch {
            return []
          }
        }),
      )
      if (!ctrl.signal.aborted) {
        setDocs(lists.flat().slice(0, 12))
        setLoading(false)
      }
    }, 200)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [q, sources])

  const hits: Hit[] = useMemo(
    () => [...matchTargets(q, targets).map((t) => ({ key: t.href, label: t.label, meta: t.group, href: t.href, section: 'Aller à' })), ...docs],
    [q, targets, docs],
  )
  useEffect(() => setActive(0), [q])

  const open = (h: Hit | undefined) => {
    if (!h) return
    setQ('')
    router.push(h.href)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, hits.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      open(hits[active])
    } else if (e.key === 'Escape') {
      setQ('')
      input.current?.blur()
    }
  }

  const shown = focus && q.trim().length > 0
  return (
    <div className="ar" role="search">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="ar-box">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          ref={input}
          className="ar-in"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => setFocus(true)}
          onBlur={() => setTimeout(() => setFocus(false), 150)}
          placeholder="Rechercher…"
          aria-label="Rechercher un écran ou une fiche"
          role="combobox"
          aria-expanded={shown}
          aria-controls={`${id}-list`}
          aria-activedescendant={shown && hits[active] ? `${id}-${active}` : undefined}
          autoComplete="off"
        />
        <kbd className="ar-k" aria-hidden="true">{mac ? '⌘K' : 'Ctrl K'}</kbd>
      </div>
      {shown && (
        <ul className="ar-res" id={`${id}-list`} role="listbox" aria-label="Résultats">
          {hits.map((h, i) => (
            <li key={h.key} role="presentation">
              {(i === 0 || hits[i - 1].section !== h.section) && <div className="ar-sec">{h.section}</div>}
              <a
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === active}
                className="ar-hit"
                href={h.href}
                onMouseEnter={() => setActive(i)}
                onClick={(e) => {
                  e.preventDefault()
                  open(h)
                }}
              >
                <b>{h.label}</b>
                {h.meta && <small>{h.meta}</small>}
              </a>
            </li>
          ))}
          {!hits.length && <li className="ar-empty">{loading ? 'Recherche…' : 'Aucun résultat.'}</li>}
          {hits.length > 0 && loading && <li className="ar-empty">Recherche des fiches…</li>}
        </ul>
      )}
    </div>
  )
}
