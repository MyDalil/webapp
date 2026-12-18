/**
 * Procédure en français pour chaque échec de la tâche de nuit (18 déc. 2026, demande de Rad) : ce que ça veut dire,
 * ce que le site devient, quoi faire. Écrit pour Saïd ou Rad, sans une ligne de code. Testé.
 */
const SPECIFIC: Record<string, string> = {
  sauvegarde: 'La copie de secours de cette nuit n’est pas faite. Le site marche normalement. Les copies des 7 derniers jours restent disponibles.',
  'rappels-rendez-vous': 'Des rappels de rendez-vous ne sont peut-être pas partis. Le site marche normalement.',
  abonnements: 'Des fins d’abonnement ne sont peut-être pas appliquées. Le site marche normalement.',
  'sponsorisations-expirees': 'Des fins de mise en avant ne sont peut-être pas appliquées. Le site marche normalement.',
  'canal-telegram': 'Une publication prévue sur le canal n’est peut-être pas partie. Le site marche normalement.',
  'campagnes-programmees': 'Une newsletter programmée n’est peut-être pas partie. Le site marche normalement.',
  'veille-neon': 'Le bot n’a pas pu lire la consommation de la base. Le site marche normalement.',
}
const GENERIC = 'Un travail de la nuit n’est pas fait. Le site marche normalement.'

/** Texte d’une ligne d’échec : sens, puis action. */
export function failureGuide(task: string, title: string, error: string): string {
  return `• ${title}\n  ${SPECIFIC[task] ?? GENERIC}\n  Le bot a déjà réessayé une fois. Que faire : appuyer sur « Relancer ». Si l’échec revient demain, écrire au bot « état du site ».\n  Détail technique : ${error.slice(0, 140)}`
}

/** Passe entière impossible (la base ne répond pas, le plus souvent). */
export function outageGuide(error: string): string {
  return [
    '🔴 La tâche de nuit n’a pas pu tourner.',
    'Cause probable : la base de données ne répond pas.',
    'Le site affiche encore ses pages gardées en mémoire. Les comptes, la recherche et les formulaires peuvent échouer.',
    'Que faire : attendre 1 heure. Si le site ne s’ouvre toujours pas : ouvrir console.neon.tech, projet « mydalil-production », et lire l’état de la base.',
    `Détail technique : ${error.slice(0, 160)}`,
  ].join('\n')
}
