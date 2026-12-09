/** Texte du rapport de la semaine (pur, testé) : chiffres de 7 jours comparés aux 7 précédents, puis actions. */
export type Periode = {
  vues: number | null
  contacts: number | null
  demandes: number | null
  partages: number | null
  membres: number | null
  abonnes: number | null
  contributions: number | null
  candidatures: number | null
  messages: number | null
  signalements: number | null
  rendezVous: number | null
  annonces: number | null
  erreurs: number | null
  erreursNouvelles: number | null
  iaMicros: number | null
}

export type Semaine = {
  du: string
  au: string
  cette: Periode
  precedente: Periode
  fichesVues: { nom: string; vues: number; contacts: number }[] | null
  recherchesSansResultat: { q: string; count: number }[] | null
  erreursTop: { message: string; count: number }[] | null
}

const fmt = (v: number) => new Intl.NumberFormat('fr-FR').format(v)

/** « 12 (+4) » : valeur et écart avec la semaine d’avant ; « à vérifier » si la lecture a échoué. */
export function trend(now: number | null, before: number | null): string {
  if (now == null) return 'à vérifier'
  if (before == null) return fmt(now)
  const d = now - before
  return d === 0 ? fmt(now) : `${fmt(now)} (${d > 0 ? '+' : '−'}${fmt(Math.abs(d))})`
}

const ACTIVITY: (keyof Periode)[] = ['vues', 'contacts', 'demandes', 'partages', 'membres', 'abonnes', 'contributions', 'candidatures', 'messages', 'signalements', 'rendezVous', 'annonces', 'erreurs']

/** Une semaine sans visite, sans demande et sans erreur ne mérite pas d’envoi. */
export function hasActivity(s: Semaine): boolean {
  return ACTIVITY.some((k) => (s.cette[k] ?? 0) > 0) || (s.recherchesSansResultat?.length ?? 0) > 0
}

const day = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Africa/Algiers' })

export function semaineText(s: Semaine): string {
  const c = s.cette
  const b = s.precedente
  const t = (k: keyof Periode) => trend(c[k], b[k])
  if (!hasActivity(s)) return `Semaine du ${day(s.du)} au ${day(s.au)} : aucune activité (ni visite de fiche, ni demande, ni erreur). Rien à faire.`
  const lines = [
    `Ce qui s’est passé du ${day(s.du)} au ${day(s.au)} (écart avec la semaine d’avant entre parenthèses)`,
    '',
    `Visiteurs : ${t('vues')} vues de fiches · ${t('contacts')} contacts (appel, WhatsApp, itinéraire) · ${t('demandes')} demandes · ${t('partages')} partages.`,
    `Inscriptions : ${t('membres')} membres · ${t('abonnes')} abonnés newsletter.`,
    `Reçu : ${t('contributions')} contributions · ${t('candidatures')} candidatures · ${t('messages')} messages · ${t('signalements')} signalements · ${t('rendezVous')} rendez-vous · ${t('annonces')} annonces.`,
    `Problèmes : ${t('erreurs')} erreurs du site, dont ${c.erreursNouvelles == null ? 'à vérifier' : fmt(c.erreursNouvelles)} nouvelles · IA : ${c.iaMicros == null ? 'à vérifier' : `${(c.iaMicros / 1_000_000).toFixed(2)} $`}.`,
  ]
  if (s.fichesVues?.length) lines.push('', 'Fiches les plus vues :', ...s.fichesVues.map((f, i) => `${i + 1}. ${f.nom} — ${fmt(f.vues)} vues, ${fmt(f.contacts)} contacts`))
  if (s.recherchesSansResultat?.length) lines.push('', 'Cherché sans résultat (contenu à ajouter) :', ...s.recherchesSansResultat.map((m) => `• « ${m.q} » (${fmt(m.count)} fois)`))
  if (s.erreursTop?.length) lines.push('', 'Erreurs les plus fréquentes :', ...s.erreursTop.map((e) => `• ${e.message} (${fmt(e.count)} fois)`))
  const todo: string[] = []
  if (s.recherchesSansResultat?.length) todo.push(`ajouter ce qui manque, en commençant par « ${s.recherchesSansResultat[0].q} »`)
  if ((c.erreursNouvelles ?? 0) > 0) todo.push('regarder les nouvelles erreurs (/admin › Pilotage › Erreurs du site)')
  if ((c.signalements ?? 0) > 0) todo.push('corriger les fiches signalées')
  if ((c.contributions ?? 0) + (c.candidatures ?? 0) + (c.messages ?? 0) > 0) todo.push('répondre aux messages reçus (/admin › Boîte de réception)')
  lines.push('', todo.length ? `À faire : ${todo.join(' ; ')}.` : 'À faire : rien d’urgent.')
  return lines.join('\n')
}

/**
 * Chiffres du jour (9 déc. 2026, demande de Rad : « des chiffres par jour » plutôt qu’une alerte par inscription).
 * Une ligne par chose arrivée la veille, rien pour un zéro ; `null` si la journée est vide (aucun envoi).
 */
export function jourText(c: Periode, dateIso: string): string | null {
  const items: [keyof Periode, string, string][] = [
    ['membres', 'inscription', 'inscriptions'], ['abonnes', 'abonné newsletter', 'abonnés newsletter'],
    ['rendezVous', 'rendez-vous', 'rendez-vous'], ['contributions', 'contribution', 'contributions'],
    ['candidatures', 'candidature', 'candidatures'], ['messages', 'message', 'messages'],
    ['signalements', 'signalement', 'signalements'], ['annonces', 'annonce', 'annonces'],
    ['vues', 'vue de fiche', 'vues de fiches'], ['contacts', 'contact (appel, WhatsApp, itinéraire)', 'contacts (appel, WhatsApp, itinéraire)'],
    ['demandes', 'demande à un pro', 'demandes à un pro'], ['erreursNouvelles', 'nouvelle erreur du site', 'nouvelles erreurs du site'],
  ]
  const lines = items.filter(([k]) => (c[k] ?? 0) > 0).map(([k, one, many]) => `• ${fmt(c[k] as number)} ${(c[k] as number) > 1 ? many : one}`)
  if (!lines.length) return null
  return [`📊 Hier sur DALIL (${day(dateIso)})`, ...lines].join('\n')
}
