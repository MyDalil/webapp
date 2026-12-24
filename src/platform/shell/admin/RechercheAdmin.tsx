import { getTranslation } from '@payloadcms/translations'
import type { I18nClient } from '@payloadcms/translations'
import type { Payload, SanitizedPermissions } from 'payload'
import type { ContentSource, NavTarget } from './adminSearch'
import { RechercheAdminClient } from './RechercheAdminClient'
import { isTeam } from './accueil'

/**
 * Barre de recherche de l’en-tête de /admin (à enregistrer en `admin.components.actions`), raccourci ⌘K ou Ctrl+K.
 * Le serveur prépare la liste des écrans que le compte peut ouvrir et les collections où chercher une fiche par son titre ;
 * le navigateur filtre les écrans sans réseau et interroge l’API Payload pour les fiches (droits du compte appliqués).
 */
type Props = { payload: Payload; i18n: I18nClient; permissions?: SanitizedPermissions; user?: unknown }

/** Collections où l’on cherche une fiche, dans l’ordre d’affichage des résultats. */
const CONTENT = ['places', 'practitioners', 'providers', 'classifieds', 'procedures', 'representations', 'pages', 'faqs', 'signalements', 'submissions', 'demandes-accompagnement', 'missions', 'members', 'campaigns', 'users']

const TOOLS: NavTarget[] = [
  { label: 'Tableau de bord', group: 'Accueil', href: '/admin', keywords: 'accueil chiffres conseils dashboard' },
  { label: 'Validation', group: 'Outils de l’équipe', href: '/admin/validation', keywords: 'valider publier brouillons revendications paiements file' },
  { label: 'Importer des adresses', group: 'Outils de l’équipe', href: '/admin/import', keywords: 'csv import fichier' },
  { label: 'Rubriques', group: 'Outils de l’équipe', href: '/admin/rubriques', keywords: 'sections menu activer' },
  { label: 'Contrôle', group: 'Outils de l’équipe', href: '/admin/controle', keywords: 'arret maintenance securite telegram' },
]

const can = (v: unknown) => (typeof v === 'object' && v !== null ? Boolean((v as { permission?: boolean }).permission ?? true) : Boolean(v))

export function RechercheAdmin({ payload, i18n, permissions, user }: Props) {
  if (!payload?.config || !user) return null
  const t = (v: unknown, fallback: string) => (v ? String(getTranslation(v as never, i18n)) : fallback)
  const targets: NavTarget[] = [...TOOLS]
  if (isTeam(user)) targets.push({ label: 'Mes connexions IA', group: 'Outils de l’équipe', href: '/admin#acces-mcp', keywords: 'oauth mcp accès codex chatgpt claude code telegram couper' })
  const sources: ContentSource[] = []
  for (const c of payload.config.collections) {
    const p = permissions?.collections?.[c.slug]
    const hidden = typeof c.admin?.hidden === 'function' ? c.admin.hidden({ user: user as never }) : c.admin?.hidden
    if (hidden || !can(p?.read) || c.slug.startsWith('payload-')) continue
    const group = c.admin?.group ? t(c.admin.group, '') : ''
    const plural = t(c.labels?.plural, c.slug)
    const singular = t(c.labels?.singular, plural)
    targets.push({ label: plural, group, href: `/admin/collections/${c.slug}`, keywords: `${singular} ${c.slug}` })
    if (can(p?.create)) targets.push({ label: `Nouveau : ${singular}`, group, href: `/admin/collections/${c.slug}/create`, keywords: `ajouter creer nouvelle ${plural}` })
    const title = c.admin?.useAsTitle
    const titleType = (c.flattenedFields ?? []).find((f) => 'name' in f && f.name === title)?.type
    if (title && CONTENT.includes(c.slug) && ['text', 'email', 'textarea'].includes(String(titleType))) sources.push({ slug: c.slug, label: plural, titleField: title })
  }
  for (const g of payload.config.globals) {
    if (!can(permissions?.globals?.[g.slug]?.read)) continue
    targets.push({ label: t(g.label, g.slug), group: g.admin?.group ? t(g.admin.group, '') : 'Réglages', href: `/admin/globals/${g.slug}`, keywords: `reglages ${g.slug}` })
  }
  sources.sort((a, b) => CONTENT.indexOf(a.slug) - CONTENT.indexOf(b.slug))
  return <RechercheAdminClient targets={targets} sources={sources} />
}
