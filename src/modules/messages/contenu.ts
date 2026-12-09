/**
 * Lecture humaine d’une demande reçue dans /admin (9 déc. 2026, demande de Rad) : le champ JSON brut affichait
 * « \n » et des guillemets au lieu du texte. Logique pure, testée (`contenu.test.ts`). Texte seulement, jamais de HTML.
 */
export type Ligne = { label: string; value: string }
export type Contenu = { lignes: Ligne[]; texte: string | null }

const LABELS: Record<string, string> = {
  from: 'De',
  to: 'À',
  receivedAt: 'Reçu le',
  attachments: 'Pièces jointes',
  message: 'Message',
  motif: 'Motif',
  titre: 'Titre',
  page: 'Page',
  admin: 'Dans /admin',
  annonce: 'Annonce n°',
  professionalSlug: 'Professionnel',
}
/** Données techniques : utiles au code, inutiles à la lecture. */
const TECHNIQUES = new Set(['resendId'])

const dateFr = (v: string) => {
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? v : d.toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Africa/Algiers' })
}

const taille = (n: unknown) => (typeof n === 'number' && n > 0 ? ` (${n < 1024 * 1024 ? `${Math.ceil(n / 1024)} Ko` : `${(n / 1024 / 1024).toFixed(1)} Mo`})` : '')

/** « businessName » → « Business name ». */
const libelle = (k: string) => LABELS[k] ?? k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())

function valeur(k: string, v: unknown): string {
  if (v == null || v === '') return ''
  if (k === 'receivedAt' && typeof v === 'string') return dateFr(v)
  if (k === 'attachments' && Array.isArray(v)) {
    return v.map((a) => (a && typeof a === 'object' ? `${(a as { filename?: string }).filename || 'sans nom'}${taille((a as { size?: unknown }).size)}` : String(a))).join(', ')
  }
  if (Array.isArray(v)) return v.map((x) => valeur('', x)).filter(Boolean).join(', ')
  if (typeof v === 'object') return Object.entries(v as Record<string, unknown>).map(([kk, vv]) => `${libelle(kk)} : ${valeur(kk, vv)}`).join(' · ')
  if (typeof v === 'boolean') return v ? 'Oui' : 'Non'
  return String(v)
}

/** Contenu reçu → lignes « libellé : valeur » + texte du message (email), dans un ordre stable. */
export function lireContenu(data: unknown): Contenu {
  if (data == null || data === '') return { lignes: [], texte: null }
  if (typeof data !== 'object' || Array.isArray(data)) return { lignes: [], texte: valeur('', data) || null }
  const obj = data as Record<string, unknown>
  const texte = typeof obj.text === 'string' && obj.text.trim() ? obj.text.trim() : null
  const lignes = Object.entries(obj)
    .filter(([k]) => k !== 'text' && !TECHNIQUES.has(k))
    .map(([k, v]) => ({ label: libelle(k), value: valeur(k, v) }))
    .filter((l) => l.value)
  return { lignes, texte }
}

export type Reponse = { date: string; auteur: string; texte: string; envoyee: boolean }

/** Fil des réponses de l’équipe → liste lisible, la plus récente en dernier. */
export function lireReponses(thread: unknown): Reponse[] {
  if (!Array.isArray(thread)) return []
  return thread
    .filter((t): t is Record<string, unknown> => !!t && typeof t === 'object')
    .map((t) => ({
      date: typeof t.at === 'string' ? dateFr(t.at) : '',
      auteur: typeof t.by === 'string' && t.by ? t.by : 'Équipe',
      texte: typeof t.text === 'string' ? t.text : '',
      envoyee: t.delivered === true,
    }))
    .filter((r) => r.texte)
}
