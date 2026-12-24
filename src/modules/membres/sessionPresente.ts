/**
 * La demande porte-t-elle une session ou une clé ? Sans cela, personne n’est connecté : inutile d’interroger la base
 * (24 déc. 2026 : un robot sans compte appelait /api/compte 700 fois par jour et empêchait la base de dormir).
 * Ne donne aucun droit : la vraie vérification reste celle de Payload.
 */
export const sessionPresente = (h: Pick<Headers, 'get'>): boolean => Boolean(h.get('authorization')) || /(?:^|;\s*)payload-token=[^;]/.test(h.get('cookie') ?? '')
