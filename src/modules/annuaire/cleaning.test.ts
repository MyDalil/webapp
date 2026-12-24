import { describe, expect, it } from 'vitest'
import { SECTORS } from '@/platform/referentiel/catalog'
import { communesAll } from '@/platform/referentiel/communes'
import { cityName, knownCities, plainAddress, plainIntro, plainName, plainWebsite, reclassify } from './cleaning'

const known = knownCities([{ city: 'El Kala', wilaya: '36' }, { city: 'Gué de Constantine', wilaya: 16 }, { city: 'ABADLA', wilaya: 8 }])
const city = (raw: string, w: number, lat?: number, lng?: number) => cityName(raw, w, { lat, lng }, communesAll() as never, known)

describe('nettoyage des fiches', () => {
  it('une seule écriture par ville', () => {
    expect(city('ABADLA', 8)).toBe('Abadla')
    expect(city('EL KALA', 36)).toBe('El Kala')
    expect(city('القبة', 16)).toBe('Kouba')
    expect(city('Kouba, Alger', 16)).toBe('Kouba')
    expect(city('VILLE INCONNUE', 36)).toBe('Ville Inconnue')
    expect(city("HAMMAM N'BAIL XX", 24)).toBe("Hammam N'Bail Xx")
  })
  it('code, « wilaya de … » : commune la plus proche, jamais une autre wilaya', () => {
    expect(city('31', 31, 35.6971, -0.6308)).toBe('Oran')
    expect(city('wilaya de Tlemcen', 13, 34.8828, -1.3167)).toBe('Tlemcen')
    expect(city('31', 31)).toBe('31')
  })
  it('ville déjà propre : inchangée', () => {
    expect(city('Bab Ezzouar', 16)).toBe('Bab Ezzouar')
    expect(city('Rue des Lilas', 16)).toBe('Rue des Lilas')
  })
  it('adresses', () => {
    expect(plainAddress('sidi Yahya\\nHydra\\n\\n')).toBe('sidi Yahya, Hydra')
    expect(plainAddress('\\nhttps://maps.app.goo.gl/a8bcPvAwqHDEmtKw7?g_st=iv')).toBeNull()
    expect(plainAddress('Rue X, bâtiment 2')).toBe('Rue X, bâtiment 2')
    expect(plainAddress('� Rond point palais d’or � ')).toBe('Rond point palais d’or')
    expect(plainAddress('Oran\\n', 'Oran')).toBeNull()
  })
  it('sites web', () => {
    expect(plainWebsite('https://أم الشقاق')).toBeNull()
    expect(plainWebsite('http://Zaza.B.F/')).toBeNull()
    expect(plainWebsite('http://batna.2/')).toBeNull()
    expect(plainWebsite('https://HTTPS://gmail.com/')).toBeNull()
    expect(plainWebsite('https://my chicken')).toBeNull()
    expect(plainWebsite('https://www.google.com/url?sa=t&url=https%3A%2F%2Fwww.univ-ouargla.dz%2Findex.php%2Ffr%2F&usg=x')).toBe('https://www.univ-ouargla.dz/index.php/fr/')
    expect(plainWebsite('http://www.chaineeldjazair.com/index.php')).toBe('http://www.chaineeldjazair.com/index.php')
    expect(plainWebsite('https://maps.app.goo.gl/SBrkw8NxTGgUt6uVA')).toBe('https://maps.app.goo.gl/SBrkw8NxTGgUt6uVA')
  })
  it('noms', () => {
    expect(plainName("Aïn el Merdja (källa i Algeriet, Aïn Témouchent, lat 35,25, long -1,45)")).toBe('Aïn el Merdja')
    expect(plainName('Boutique Guzel Arij\\n     Linda Soli')).toBe('Boutique Guzel Arij Linda Soli')
    expect(plainName('sovrano pizza au feu de bois 🍕')).toBe('sovrano pizza au feu de bois')
    expect(plainName('Cache volant Tarek 0557 38 41 01 /0791 07 49 66')).toBe('Cache volant Tarek')
    expect(plainName('La Crèche du Génie, tél. 0792263771')).toBe('La Crèche du Génie')
    expect(plainName('Eva Fitness Club®')).toBe('Eva Fitness Club®')
    expect(plainName('Stade du 5 juillet 1962')).toBe('Stade du 5 juillet 1962')
    expect(plainName('Restaurant 7/7 (centre)')).toBe('Restaurant 7/7 (centre)')
  })
  it('introduction', () => {
    expect(plainIntro('École à القبة (wilaya de Alger).', 'القبة', 'Kouba')).toBe('École à Kouba (wilaya d’Alger).')
    expect(plainIntro('Service public à المرادية El Mouradia (wilaya d’Alger). Géré par X.', 'El Mouradia', 'El Mouradia')).toBe('Service public à El Mouradia (wilaya d’Alger). Géré par X.')
    expect(plainIntro('Établissement d’enseignement supérieur à عين تموشنت (wilaya d’Aïn Témouchent).', 'Aïn Témouchent', 'Aïn Témouchent')).toBe('Établissement d’enseignement supérieur à Aïn Témouchent (wilaya d’Aïn Témouchent).')
    expect(plainIntro('École à Blida, dans la wilaya de Blida.', 'Blida', 'Blida')).toBe('École à Blida, dans la wilaya de Blida.')
  })
  it('catégories : le métier écrit dans le nom', () => {
    expect(reclassify('Gynécologue Dr DIB', 'Laboratoires')?.category).toBe('Médecins')
    expect(reclassify('AGORA Dental Clinic   DR Boutebba', 'Laboratoires')?.category).toBe('Dentistes')
    expect(reclassify('Laboratoire Dentaire Kadir Youcef', 'Laboratoires')).toBeNull()
    expect(reclassify('Degital Liberty Dental Lab', 'Laboratoires')).toBeNull()
    expect(reclassify("Laboratoire d'analyses médicales Dr X", 'Laboratoires')).toBeNull()
    expect(reclassify('Auto École Alia', 'Formation professionnelle')?.category).toBe('Auto-écoles')
    expect(reclassify('Crèche et École Privée Thilelli', 'Formation professionnelle')).toBeNull()
    expect(reclassify('Pharmacie Centrale des Hôpitaux', 'Administrations')).toBeNull()
    expect(reclassify('Restaurant Les Voyageurs', 'Restaurants')).toBeNull()
    expect(reclassify('Voyageurs', 'Hôtels')).toBeNull()
    expect(reclassify('Institut des Sciences Vétérinaires Constantine', 'Universités')).toBeNull()
  })
  it('chaque nouvelle catégorie existe bien dans son secteur', () => {
    for (const [n, c] of [['Auto-école X', 'Formation professionnelle'], ['Dentiste X', 'Laboratoires'], ['Pédiatre X', 'Laboratoires'], ['Crèche X', 'Artisans'], ['Pharmacie X', 'Cafés'], ['Mosquée X', 'Parcs'], ['Lycée X', 'Universités'], ['Cabinet vétérinaire X', 'Administrations'], ['X Travel', 'Administrations'], ['Notaire X', 'Avocats'], ['Agence immobilière X', 'Administrations'], ['Plomberie X', 'Alimentation']]) {
      const r = reclassify(n, c)
      expect(SECTORS.find((s) => s.slug === r?.sector)?.categories, n).toContain(r?.category)
    }
  })
})

describe('noms arabes dans une phrase française', () => {
  it('exploitant connu : nom officiel ; inconnu : phrase retirée', () => {
    expect(plainIntro('Station-service à Saoula (wilaya d’Alger). Géré par نفطال. Informations issues d’OpenStreetMap.', 'Saoula', 'Saoula')).toBe('Station-service à Saoula (wilaya d’Alger). Géré par Naftal. Informations issues d’OpenStreetMap.')
    expect(plainIntro('Café à Oran (wilaya d’Oran). Géré par محمد. Informations issues d’OpenStreetMap.', 'Oran', 'Oran')).toBe('Café à Oran (wilaya d’Oran). Informations issues d’OpenStreetMap.')
  })
  it('localité du Sud', () => {
    expect(cityName('برج باجي مختار', 50, {}, [], new Map())).toBe('Bordj Badji Mokhtar')
  })
})

describe('laboratoires mal rangés (24 déc. 2026)', () => {
  const to = (n: string) => reclassify(n, 'Laboratoires')?.category ?? null
  it('déplace ce que le nom prouve', () => {
    expect(to('Endocrinologue Diabetologue Dr. M. Makhlouf epouse Khalfa')).toBe('Médecins')
    expect(to('عيادة الدكتور محمد غمام')).toBe('Médecins')
    expect(to('Clinique Les Rosiers')).toBe('Cliniques')
    expect(to('عيادة الامل لجراحة الاسنان')).toBe('Dentistes')
  })
  it('laisse en place un vrai laboratoire et les cas douteux', () => {
    for (const n of ['Laboratoire Dr. Abbassi', 'Laboratoire d’Anatomie Pathologique Dr. Abbassi', 'Dr. Benali', 'CIM Dr. Bendimerad & Dr. Bouaroudj', 'عيادة الأمل للتصوير الطبي', 'Centre Dunes Esthétique', 'QodsLab', 'مركز الحجامة و الطب البديل / مقران ربيعة']) expect(to(n)).toBeNull()
  })
})
