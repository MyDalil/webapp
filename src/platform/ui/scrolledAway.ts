'use client'

import { useEffect, useState } from 'react'

/** Boutons flottants sur mobile : vrai quand la personne descend (lecture), faux dès qu’elle remonte. */
export function useScrolledAway(): boolean {
  const [away, setAway] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (Math.abs(y - last) < 8) return
      setAway(y > last && y > 120)
      last = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return away
}
