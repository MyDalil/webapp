import { describe, expect, it } from 'vitest'
import { enFrancais } from './darija'

describe('recherche en darija et en arabe', () => {
  it.each([
    ['win kayen tbib snan f wahran', 'Dentiste Oran'],
    ['وين كاين طبيب السنان في وهران', 'Dentiste Oran'],
    ['وين كاين سبيطار فوهران', 'Hôpital Oran'],
    ['نحوس على تريسيان في سطيف', 'Électricité Sétif'],
    ['nhawes 3la plombi f stif', 'Plomberie Sétif'],
    ['طبيب عيون في سطيف', 'Ophtalmologue Sétif'],
    ['صيدلية', 'Pharmacie'],
    ['kra dar f oran', 'Location d’appartement Oran'],
    ['كيفاش نجدد الباسبور', 'Passeport biométrique'],
    ['sbitar mustapha', 'Hôpital mustapha'],
  ])('%s → %s', (q, fr) => expect(enFrancais(q)).toBe(fr))
  it.each(['dentiste à Alger', 'mosquée Ketchaoua', 'مسجد النور', 'Winner Art', 'renouveler mon passeport', 'restaurant el bahdja', 'fin de chantier', 'hôtel el djazair el biar', 'العيون', ''])('laisse intact : %s', (q) => expect(enFrancais(q)).toBeNull())
})
