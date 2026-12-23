import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import { deferred } from '@/platform/deferredData'

/**
 * « Docteur Démo » (demande de Rad, 19 et 23 déc. 2026) : la fiche d’exemple prend les données de la maquette du 10 déc.
 * Supprimée en production le 7 déc. ; elle y est recréée. Adresse fictive, repère au centre de Tizi Ouzou : l’adresse de la maquette
 * est celle d’un vrai cabinet. Marquée « Démo », exclue du plan du site et de Google.
 */
const DAYS = ['6', '0', '1', '2', '3', '4'] as const

export const up = deferred(
  '20261223_190000_docteur_demo',
  async ({ payload, req }: MigrateUpArgs): Promise<void> => {
    const data = {
      name: 'Docteur Démo',
      title: 'Médecin généraliste (exemple)',
      demo: true,
      status: 'published' as const,
      identityVerified: false,
      specialties: ['medecine-generale' as const],
      bio: 'Fiche d’exemple pour découvrir la prise de rendez-vous DALIL : agenda en ligne, confirmation par email, ajout à votre agenda, consultation en visio. Aucun vrai praticien derrière : aucune consultation n’a lieu.',
      languages: ['ar' as const, 'fr' as const, 'kab' as const],
      cabinetName: null,
      address: 'Adresse d’exemple',
      city: 'Tizi Ouzou',
      wilaya: '15' as const,
      lat: 36.7118,
      lng: 4.0459,
      modes: ['cabinet' as const, 'visio' as const],
      fee: '0 DA (démo)',
      payment: 'Aucun (démo)',
      slotMinutes: 30,
      minNoticeHours: 1,
      horizonDays: 60,
      cancelNoticeHours: 1,
      motifs: [{ name: 'Première consultation', minutes: 30 }, { name: 'Consultation de suivi', minutes: 30 }],
      weekly: DAYS.map((day) => ({ day, start: '08:30', end: '17:30', mode: 'both' as const })),
    }
    const { docs } = await payload.find({ collection: 'practitioners', req, overrideAccess: true, depth: 0, limit: 1, where: { slug: { equals: 'demo-praticien' } } })
    if (docs[0]) await payload.update({ collection: 'practitioners', id: docs[0].id, req, overrideAccess: true, data })
    else await payload.create({ collection: 'practitioners', req, overrideAccess: true, data: { ...data, slug: 'demo-praticien' } })
  },
  { reindex: false },
)

export async function down(_args: MigrateDownArgs): Promise<void> {}
