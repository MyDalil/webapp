import type { Field } from 'payload'

/**
 * « Horaires d’ouverture exceptionnels » (libellé Google Business Profile) : Ramadan, jours fériés, événements spéciaux.
 * Partagé par les praticiens, les prestataires et les lieux. Un jour « Fermé » bloque la réservation (praticiens, prestataires).
 */
export const SPECIAL_HOURS_LABEL = 'Horaires d’ouverture exceptionnels'
export const SPECIAL_KINDS = [
  { label: 'Ramadan', value: 'ramadan' },
  { label: 'Jours fériés', value: 'feries' },
  { label: 'Événements spéciaux', value: 'evenements' },
] as const
export type SpecialHour = { kind?: string | null; from?: string | null; to?: string | null; closed?: boolean | null; open?: string | null; close?: string | null }

export const specialHoursField = (): Field => ({
  name: 'specialHours',
  type: 'array',
  label: SPECIAL_HOURS_LABEL,
  labels: { singular: 'Période', plural: 'Périodes' },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'kind', type: 'select', label: 'Jours', required: true, defaultValue: 'ramadan', options: SPECIAL_KINDS.map((k) => ({ ...k })) },
        { name: 'from', type: 'date', label: 'Du', required: true },
        { name: 'to', type: 'date', label: 'Au', required: true },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'closed', type: 'checkbox', label: 'Fermé', defaultValue: false },
        { name: 'open', type: 'text', label: 'De', admin: { description: 'HH:MM' } },
        { name: 'close', type: 'text', label: 'À', admin: { description: 'HH:MM' } },
      ],
    },
  ],
})

const day = (v?: string | null) => (v ? String(v).slice(0, 10) : '')


const KIND_LABEL: Record<string, string> = Object.fromEntries(SPECIAL_KINDS.map((k) => [k.value, k.label]))
const short = (v: string) => {
  const [y, m, d] = v.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

/** Lignes affichées sur la fiche publique, périodes en cours ou à venir seulement (libellé, dates, horaires). */
export function specialHoursLines(list: SpecialHour[] | null | undefined, today = new Date().toISOString().slice(0, 10)): { label: string; dates: string; time: string }[] {
  return (list ?? [])
    .filter((s) => s.from && s.to && day(s.to) >= today)
    .sort((a, b) => day(a.from).localeCompare(day(b.from)))
    .map((s) => ({
      label: KIND_LABEL[String(s.kind)] ?? KIND_LABEL.evenements,
      dates: day(s.from) === day(s.to) ? short(day(s.from)) : `${short(day(s.from))} – ${short(day(s.to))}`,
      time: s.closed ? 'Fermé' : s.open && s.close ? `${s.open} – ${s.close}` : 'Ouvert',
    }))
}

/** Champ photos multiples (la première sert de couverture). */
export const photosField = (): Field => ({ name: 'photos', type: 'upload', relationTo: 'media', hasMany: true, maxRows: 20, label: 'Photos', admin: { description: 'La première sert de photo de couverture.' } })

/** Critères Google Business Profile, appliqués à l’envoi. */
export const PHOTO_RULES = { types: ['image/jpeg', 'image/png'], minBytes: 10 * 1024, maxBytes: 5 * 1024 * 1024, minSide: 250, recommended: 720, technicalMax: 20 } as const

