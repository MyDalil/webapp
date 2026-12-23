'use client'

import { useLangRouter } from '@/platform/ui/lang'
import { useTx } from '@/platform/ui/text'

/** « Changer de ville » : la liste du téléphone s’ouvre, le choix relance la même recherche dans cette wilaya. */
export function CityPicker({ text, label, wilayas }: { text: string; label: string; wilayas: string[] }) {
  const router = useLangRouter()
  const tx = useTx()
  return (
    <span className="sr-pill sr-city">
      <span aria-hidden="true">{label}</span>
      <select aria-label={tx('Changer de ville')} value="" onChange={(e) => e.target.value && router.push(`/recherche?q=${encodeURIComponent(`${text} à ${e.target.value}`)}`)}>
        <option value="" disabled>
          {label}
        </option>
        {wilayas.map((w) => (
          <option key={w}>{w}</option>
        ))}
      </select>
    </span>
  )
}
