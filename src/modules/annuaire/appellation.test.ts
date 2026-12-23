import { describe, expect, it } from 'vitest'
import { appellation } from './appellation'

const t = (name: string, cat: string, ...towns: string[]) => appellation(name, cat, towns).titre
describe('une seule façon d’écrire les noms (exemple A)', () => {
  it.each([
    ['Cabinet dentaire Dr Ghazli', 'Cabinet dentaire Dr Ghazli'],
    ['Cabinet de Dentisterie Esthétique Dr Barkat', 'Cabinet dentaire Dr Barkat'],
    ['Alloui Mekiri', 'Cabinet dentaire Alloui Mekiri'],
    ['Deramchi Dental Clinic', 'Clinique dentaire Deramchi'],
    ['Cabinet de chirurgie et dentisterie esthétique', 'Cabinet dentaire'],
    ['Dentiste Dr. BARED', 'Cabinet dentaire Dr Bared'],
    ['Cabinet Dentaire Dr L. Katem', 'Cabinet dentaire Dr L. Katem'],
    ['Guermi Dental Center Dr Guermi Mohamed El Amine', 'Clinique dentaire Dr Guermi Mohamed El Amine'],
    ['Cabinet dentaire Dr F.KRIKROU', 'Cabinet dentaire Dr F. Krikrou'],
    ['Audin dental-Alger', 'Cabinet dentaire Audin'],
    ['Cabinet Dentaire La Couronne', 'Cabinet dentaire La Couronne'],
    ['عيادة الدكتور كردي لطب وجراحة الأسنان', 'Cabinet dentaire Dr كردي'],
    ['Laboratoire de Prothèse Dentaire', 'Laboratoire de Prothèse Dentaire'],
    ['Conseil de l’ordre des médecins dentistes d’Alger', 'Conseil de l’ordre des médecins dentistes d’Alger'],
  ])('dentiste : %s', (n, v) => expect(t(n, 'Dentistes', 'Alger')).toBe(v))

  it('médecins : le nom devant, la spécialité dessous', () => {
    expect(appellation('Dermatologue Dr BENALI', 'Médecins')).toEqual({ titre: 'Cabinet médical Dr Benali', metier: 'Dermatologue' })
    expect(appellation('Cabinet de Gynecologie Dr. Bendouma', 'Médecins').metier).toBe('Gynécologue')
    expect(t('Dr Louahchi Gynecologue Tizi Ouzou', 'Médecins', 'Tizi Ouzou')).toBe('Cabinet médical Dr Louahchi')
  })
  it('n’invente pas un cabinet : une boutique mal rangée garde son nom', () => {
    expect(t('عطارة وبهارات السوفي', 'Médecins')).toBe('عطارة وبهارات السوفي')
    expect(t('Lafifi Optika', 'Médecins')).toBe('Lafifi Optika')
  })
  it('type ajouté seulement s’il manque ; autres catégories inchangées', () => {
    expect(t('Cherifi', 'Pharmacies')).toBe('Pharmacie Cherifi')
    expect(t('Pharmacie Cherifi', 'Pharmacies')).toBe('Pharmacie Cherifi')
    expect(t('Masjid Es Sunna', 'Mosquées')).toBe('Masjid Es Sunna')
    expect(appellation('Le Tantra', 'Restaurants')).toEqual({ titre: 'Le Tantra', metier: 'Restaurant' })
  })
})
