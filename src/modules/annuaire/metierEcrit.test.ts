import { describe, expect, it } from 'vitest'
import { SECTORS } from '@/platform/referentiel/catalog'
import { HORS_ANNUAIRE, MEME_LIEU, METIER_TROUVE } from './data/metiersTrouves'
import { introDuMetier, metierEcrit, nomDuCollege } from './metierEcrit'

const cas: [string, string | null, string, string | null][] = [
  // nom, nom arabe, catégorie actuelle, catégorie attendue (null = ne change pas)
  ['Polyclinique de Boghni', null, 'Hôpitaux', 'Cliniques'],
  ['Technicum de Debila', 'متقن الدبيلة', 'Écoles', 'Lycées'],
  ['Boulangerie El Houda', 'مخبزة الهدى', 'Alimentation', 'Pâtisseries'],
  ['École élémentaire', 'متوسطة هواري بومدين', 'Écoles primaires', 'Collèges'],
  ['Cabinet Médical Dr. Hachemi', null, 'Cliniques', 'Médecins'],
  ['Nova dental-dr Louar', null, 'Cliniques', 'Dentistes'],
  ['مدرسة تعليم السياقة بوعلام رابح', null, 'Formation professionnelle', 'Auto-écoles'],
  ['بلدية تلعصة', null, 'Monuments et sites historiques', 'Services municipaux'],
  ['Cabinet vétérinaire Dr Amrani', null, 'Médecins', 'Vétérinaires'],
  // Rien n’est deviné.
  ['Dr. Benali', null, 'Laboratoires', null],
  ['Hammam Debagh', 'حمام دباغ', 'Bureaux de poste', null],
  ['Université', 'الجامعة', 'Gares et stations', null],
  ['Matelas orthopédique Cubaco', null, 'Équipement de la maison', null],
  ['Laboratoire de prothèse dentaire', null, 'Laboratoires', null],
  ['Hôtel de ville', null, 'Services municipaux', null],
  ['Eurosport fitness', null, 'Habillement', null],
  ['École supérieure vétérinaire', null, 'Universités', null],
]

describe('métier écrit dans le nom', () => {
  it.each(cas)('%s (%s), %s → %s', (nom, ar, categorie, attendu) => expect(metierEcrit(nom, ar, categorie)).toBe(attendu))
  it('une fiche rangée ne bouge plus', () => {
    for (const [nom, ar, , vers] of cas) if (vers) expect(metierEcrit(nom, ar, vers)).toBeNull()
  })
  it('phrase d’introduction : seul le métier change', () => {
    expect(introDuMetier('École à Ouargla (wilaya d’Ouargla). Informations issues d’OpenStreetMap, à vérifier par DALIL.', 'Ouargla', 'Collèges')).toBe('Collège à Ouargla (wilaya d’Ouargla). Informations issues d’OpenStreetMap, à vérifier par DALIL.')
    expect(introDuMetier('Texte écrit à la main.', 'Alger', 'Médecins')).toBe('Texte écrit à la main.')
    expect(nomDuCollege('École élémentaire Mohammed Rassim', 'Collèges')).toBe('Collège Mohammed Rassim')
  })
  it('métiers trouvés en ligne : catégories réelles, aucune fiche citée deux fois', () => {
    const categories = SECTORS.flatMap((s) => s.categories)
    for (const c of Object.keys(METIER_TROUVE)) expect(categories).toContain(c)
    const slugs = [...Object.values(METIER_TROUVE).flat(), ...Object.keys(HORS_ANNUAIRE)]
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const [drop, keep] of MEME_LIEU) expect(drop).not.toBe(keep)
  })
})
