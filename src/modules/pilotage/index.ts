/** Porte du pilotage : tableau de bord chiffré et conseils (5 déc. 2026). */
import { tableauActions } from './tableau'
export const pilotageActions = [...tableauActions]
export { gatherChiffres, tableauText } from './tableau'
export { conseils, type Chiffres, type Conseil } from './conseils'
