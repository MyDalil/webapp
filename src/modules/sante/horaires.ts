/** Horaires du cabinet en clair, depuis l’agenda du praticien : « sam. – jeu. · 08h30 – 17h30 ». Semaine algérienne : samedi en premier. */
type Range = { day: string; start: string; end: string }
const WEEK = ['6', '0', '1', '2', '3', '4', '5']

export function weeklyLines(weekly: Range[] | null | undefined, locale = 'fr-FR'): string[] {
  // 3 janv. 2027 = dimanche (jour 0).
  const name = (d: string) => new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2027, 0, 3 + Number(d))))
  const at = (h: string) => (locale.startsWith('fr') ? h.replace(':', 'h') : h)
  const hours = WEEK.map((d) =>
    (weekly ?? [])
      .filter((w) => w.day === d)
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((w) => `${at(w.start)} – ${at(w.end)}`)
      .join(', '),
  )
  const lines: string[] = []
  for (let i = 0; i < 7; ) {
    let j = i
    while (j < 6 && hours[j + 1] === hours[i]) j++
    if (hours[i]) lines.push(`${i === j ? name(WEEK[i]) : `${name(WEEK[i])} – ${name(WEEK[j])}`} · ${hours[i]}`)
    i = j + 1
  }
  return lines
}
