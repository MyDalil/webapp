/** Porte du pilotage : tableau de bord chiffré et conseils (5 déc. 2026), rapport de la semaine (7 déc. 2026). */
import { semaineActions } from './semaine'
import { tableauActions } from './tableau'
export const pilotageActions = [...tableauActions, ...semaineActions]
export { gatherChiffres, tableauText } from './tableau'
export { dailyFigures, gatherSemaine, weeklyReport } from './semaine'
export { conseils, type Chiffres, type Conseil } from './conseils'
