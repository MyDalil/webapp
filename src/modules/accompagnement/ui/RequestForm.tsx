'use client'

import { useTx } from '@/platform/ui/text'
import { useState, type FormEvent } from 'react'
import { proofHeaders } from '@/platform/security/proofClient'
import { gateFocus, requireMember } from '@/platform/ui/memberGate'

/** Demande d’accompagnement (liste d’attente tant que l’offre n’est pas ouverte). Aucun paiement ici. */
export function RequestForm({ pack, waitlist, persons = 1 }: { pack: string; waitlist: boolean; persons?: number }) {
  const tx = useTx()
  const [state, setState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [msg, setMsg] = useState('')

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const fd = Object.fromEntries(new FormData(form))
    if (!(await requireMember())) return
    setState('loading')
    setMsg(tx('Envoi en cours…'))
    try {
      const r = await fetch('/api/accompagnement', { method: 'POST', headers: await proofHeaders({ 'content-type': 'application/json' }), body: JSON.stringify({ ...fd, pack, persons }) })
      const j = await r.json()
      if (!r.ok || j?.ok !== true) throw new Error(j?.error ?? tx('Envoi impossible.'))
      setState('success')
      setMsg(j.waitlist ? tx('C’est noté : nous vous écrivons dès l’ouverture. Rien à payer aujourd’hui.') : tx('Demande reçue : un conseiller vous contacte pour fixer votre appel.'))
      form.reset()
    } catch (err) {
      setState('error')
      setMsg(err instanceof Error ? err.message : tx('Une erreur est survenue.'))
    }
  }

  return (
    <form className="ac-form" onSubmit={onSubmit} onFocusCapture={gateFocus} aria-busy={state === 'loading'}>
      <label>
        {tx('Nom')}
        <input name="name" required maxLength={120} autoComplete="name" />
      </label>
      <label>
        {tx('Email')}
        <input name="email" type="email" required autoComplete="email" />
      </label>
      <label>
        {tx('Téléphone ou WhatsApp')}{' '}<small>{tx('(facultatif)')}</small>
        <input name="phone" type="tel" maxLength={30} autoComplete="tel" />
      </label>
      <label>
        {tx('Pays de résidence')}{' '}<small>{tx('(facultatif)')}</small>
        <input name="country" maxLength={80} autoComplete="country-name" />
      </label>
      <label className="is-wide">
        {tx('Votre situation')}{' '}<small>{tx('(facultatif)')}</small>
        <textarea name="message" rows={4} maxLength={3000} />
      </label>
      <button type="submit" className="sr-pill is-primary" disabled={state === 'loading' || state === 'success'}>
        {waitlist ? tx('M’inscrire sur la liste d’attente') : tx('Envoyer ma demande')}
      </button>
      <small role="status" className={state === 'error' ? 'form-error' : state === 'success' ? 'form-success' : ''}>
        {msg || tx('Vos coordonnées servent seulement à vous recontacter pour cet accompagnement.')}
      </small>
    </form>
  )
}
