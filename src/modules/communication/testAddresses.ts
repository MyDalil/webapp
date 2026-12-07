/**
 * Adresses d’un envoi de test de newsletter (7 déc. 2026, demande de Rad : tester l’arrivée en spam chez Gmail,
 * Outlook, Yahoo, mail-tester…). Toute adresse valide est acceptée ; 5 au plus par test. Hors de l’équipe, l’envoi
 * attend le clic signé d’un administrateur (voir `tester_newsletter`).
 */
export const TEST_MAX = 5
/** Tests vers des adresses hors de l’équipe : 20 par jour au plus. */
export const TEST_DAILY = 20

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/

/** Lit une liste d’adresses (virgules, points-virgules, espaces ou lignes) : minuscules, sans doublon. */
export function testAddresses(raw: string | null | undefined): { ok: true; list: string[] } | { ok: false; error: string } {
  const list = [...new Set((raw ?? '').split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))]
  const bad = list.filter((x) => !EMAIL.test(x))
  if (bad.length) return { ok: false, error: `Adresse invalide : ${bad.join(', ')}.` }
  if (list.length > TEST_MAX) return { ok: false, error: `${TEST_MAX} adresses de test au plus (reçu : ${list.length}).` }
  return { ok: true, list }
}
