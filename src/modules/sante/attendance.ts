/**
 * Présence au rendez-vous (règle Doctolib, décision de Rad du 11 déc. 2026) : le praticien titulaire de l’agenda marque
 * un rendez-vous passé « Non honoré » (`no_show`), ou revient à « Honoré » (`completed`). Fonctions pures, testées.
 */
export type Attendance = 'no_show' | 'completed'

export const isAttendance = (v: unknown): v is Attendance => v === 'no_show' || v === 'completed'

/** Un rendez-vous terminé, non annulé, peut changer de présence ; jamais un rendez-vous à venir ni annulé. */
export const attendanceOpen = (a: { status: string; end: string }, now = Date.now()) => ['confirmed', 'completed', 'no_show'].includes(a.status) && Date.parse(a.end) < now

/** Valeur affichée côté praticien : « Non honoré » si marqué, sinon « Honoré ». */
export const attendanceOf = (status: string): Attendance => (status === 'no_show' ? 'no_show' : 'completed')
