import { expect, it } from 'vitest'
import { directorySpecialty } from './specialties'

it('ne présente pas un autre métier en réponse à une recherche santé', () => {
  const dental = directorySpecialty('dentiste')
  expect(dental.category).toBe('Dentistes')
  expect(dental.test({ name: 'Cabinet', category: 'Dentistes' })).toBe(true)
  expect(dental.test({ name: 'Dermatologue', category: 'Médecins' })).toBe(false)
  const child = directorySpecialty('pediatrie')
  expect(child.test({ name: 'Cabinet pédiatre', category: 'Médecins' })).toBe(true)
  expect(child.test({ name: 'Cabinet adulte', category: 'Médecins' })).toBe(false)
})
