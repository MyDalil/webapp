'use client'

import { useEffect } from 'react'
import { hasMemberHint } from '@/platform/ui/memberHint'
import { usePath } from '@/platform/ui/lang'

/** Historique du membre connecté (recherches, fiches vues) ; aucune requête pour un visiteur sans compte. */
export function HistoryBeacon({ k, text }: { k: 'search' | 'view'; text: string }) {
  const path = usePath()
  useEffect(() => {
    if (!text || !hasMemberHint()) return
    const href = k === 'search' ? `${path}${window.location.search}` : path
    void fetch('/api/compte/historique', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ k, text, href }), keepalive: true }).catch(() => null)
  }, [k, text, path])
  return null
}
