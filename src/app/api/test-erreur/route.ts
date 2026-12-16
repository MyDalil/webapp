/**
 * Déclencheur d’erreur pour le test du journal des erreurs (CI seulement).
 * Hors CI (`DALIL_TEST_ERRORS` absent) : 404, sans lire la base.
 */
export function GET() {
  if (process.env.DALIL_TEST_ERRORS !== '1') return new Response(null, { status: 404 })
  throw new Error('Erreur simulée pour le test du journal')
}
