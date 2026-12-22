'use client'

import { useTx } from '@/platform/ui/text'
import { useState, type FormEvent } from 'react'
import { WILAYAS } from '@/platform/referentiel/catalog'
import { SmartText } from '@/platform/ui/SmartText'
import { proofHeaders } from '@/platform/security/proofClient'
import { gateFocus, requireMember } from '@/platform/ui/memberGate'

export function ApplicationForm() {
  const tx = useTx()
  const [msg, setMsg] = useState('')
  const [sending, setSending] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    if (!(await requireMember())) return
    setSending(true)
    setMsg(tx('Envoi…'))
    try {
      const r = await fetch('/api/applications', { method: 'POST', headers: await proofHeaders({ 'content-type': 'application/json' }), body: JSON.stringify(Object.fromEntries(new FormData(form))) })
      const j = await r.json().catch(() => null)
      if (!r.ok || j?.ok !== true) return setMsg(j?.error ?? tx('Impossible d’envoyer la candidature. Votre texte est conservé.'))
      form.reset()
      setMsg(tx('Candidature enregistrée. Vous pouvez suivre son statut dans votre espace.'))
    } catch {
      setMsg(tx('Envoi impossible. Votre texte est conservé, vous pouvez réessayer.'))
    } finally {
      setSending(false)
    }
  }
  return (
    <form className="product-form" onSubmit={submit} onFocusCapture={gateFocus} aria-busy={sending}>
      <div className="form-grid">
        <label>
          <span>{tx('Nom de l’activité *')}</span>
          <input name="businessName" required maxLength={120} />
        </label>
        <label>
          <span>{tx('Catégorie *')}</span>
          <input name="category" required maxLength={80} />
        </label>
        <label>
          <span>{tx('Wilaya *')}</span>
          <select name="wilaya" required defaultValue="">
            <option value="" disabled>
              {tx('Choisir')}
            </option>
            {WILAYAS.map((w) => (
              <option key={w.code}>{w.name}</option>
            ))}
          </select>
        </label>
        <label>
          <span>{tx('Téléphone *')}</span>
          <input name="phone" type="tel" autoComplete="tel" required maxLength={30} />
        </label>
        <label>
          <span>{tx('Email *')}</span>
          <input name="email" type="email" autoComplete="email" required maxLength={180} placeholder={tx('contact@votre-activite.com')} />
        </label>
      </div>
      <label>
        <span>{tx('Activité et services *')}</span>
        <SmartText multiline sentence name="description" required minLength={30} maxLength={1200} rows={5} />
      </label>
      <button className="green-button" type="submit" disabled={sending}>
        {tx('Déposer ma candidature')}
      </button>
      <p className="form-status" aria-live="polite">
        {msg}
      </p>
    </form>
  )
}
