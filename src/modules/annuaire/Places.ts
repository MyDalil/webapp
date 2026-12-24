import { specialHoursField } from '@/platform/referentiel/horaires'
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, CollectionBeforeValidateHook, CollectionConfig } from 'payload'
import { revalidateLangs } from '@/platform/revalidate'
import { oublier } from '@/platform/lecture'
import { etiquettesFiche } from './etiquettes'
import { contactField, guardPublication, keepPublishedBase, markTechnicalUpdate, isAdmin, isAdminField, isStaff, isStaffField, publishedOrStaff } from '@/platform/access'
import { SECTORS, WILAYAS } from '@/platform/referentiel/catalog'
import { criteriaFor, requireProof, verificationTab } from '@/modules/confiance'
import { scorePlace } from './ranking'
import { indexPlace, unindexPlace } from './search'
import { markReportsPublished } from './Signalements'
import { LANGUAGES } from '@/platform/referentiel/languages'
import { slugify } from '@/platform/referentiel/slug'
import { splitPlaceName } from '@/platform/referentiel/accents'
import { cleanAddress } from './cleanAddress'
import { translateOnPublish } from '@/platform/i18n/auto'

const wilayaLabel = (code?: string | null) => (code ? WILAYAS.find((w) => String(w.code) === String(code))?.name : undefined)


/** Slug automatique + critères du secteur pré-remplis à la première saisie. */
const prepare: CollectionBeforeValidateHook = ({ data, originalDoc, req }) => {
  if (!data) return data
  // Noms importés : accents français rétablis, nom en plusieurs langues réparti dans ses champs.
  if (typeof data.name === 'string') {
    const n = splitPlaceName(data.name)
    data.name = n.name
    if (n.nameEn && !data.nameEn && !originalDoc?.nameEn) data.nameEn = n.nameEn
    if (n.nameAr && !data.nameAr && !originalDoc?.nameAr) data.nameAr = n.nameAr
  }
  // Adresse sans information (« anywhere », pays, nom de la ville) : vide (19 déc. 2026).
  if (typeof data.address === 'string') data.address = cleanAddress(data.address, data.city ?? originalDoc?.city, wilayaLabel(data.wilaya ?? originalDoc?.wilaya))
  if (!data.slug && data.name) data.slug = slugify(`${data.name} ${data.city ?? ''}`) || `lieu-${Date.now().toString(36)}`
  // Copie technique d’une photo libre déjà comptée dans externalPhotos : le classement ne change pas (keepScore).
  if (!req?.context?.keepScore) data.score = scorePlace({ ...(originalDoc ?? {}), ...data })
  if (data.sector && (!data.criteria || data.criteria.length === 0)) data.criteria = criteriaFor(data.sector)
  return data
}

/** Le site public se met à jour dès qu’une fiche est enregistrée, sans redéploiement. */
const refresh: CollectionAfterChangeHook = ({ doc, previousDoc, req }) => {
  if (req.context?.skipRevalidate) return doc
  // Brouillon jamais publié : le site public ne change pas.
  if (doc._status !== 'published' && previousDoc?._status !== 'published') return doc
  try {
    // Listes et compteurs où la fiche paraît ou paraissait : les pages qui les lisent sont refaites à leur prochaine visite.
    oublier(etiquettesFiche(doc, previousDoc))
    revalidateLangs('/annuaire')
    revalidateLangs(`/annuaire/${doc.sector}`)
    revalidateLangs(`/adresses/${doc.slug}`)
    if (previousDoc?.slug && previousDoc.slug !== doc.slug) revalidateLangs(`/adresses/${previousDoc.slug}`)
  } catch {
    // hors contexte Next (migrations, scripts) : rien à rafraîchir
  }
  return doc
}

const forget: CollectionAfterDeleteHook = ({ doc }) => {
  try {
    oublier(etiquettesFiche(doc))
  } catch {
    // hors contexte Next : rien à rafraîchir
  }
  return doc
}

export const Places: CollectionConfig = {
  slug: 'places',
  labels: { singular: 'Adresse', plural: 'Adresses' },
  admin: {
    group: 'Annuaire',
    useAsTitle: 'name',
    defaultColumns: ['name', 'sector', 'city', 'verification', '_status', 'updatedAt'],
    listSearchableFields: ['name', 'city', 'category', 'address'],
    preview: (doc) => `/api/preview?slug=${doc.slug}`,
  },
  versions: { drafts: true },
  // Corbeille : « supprimer » met de côté 30 jours, restaurable (action restaurer_corbeille, bot ou IA).
  trash: true,
  defaultSort: 'name',
  access: { read: publishedOrStaff, create: isStaff, update: isStaff, delete: isAdmin },
  hooks: { beforeOperation: [markTechnicalUpdate], beforeValidate: [prepare], beforeChange: [guardPublication('_status'), keepPublishedBase, requireProof], afterChange: [refresh, indexPlace, translateOnPublish('_status'), markReportsPublished], afterDelete: [unindexPlace, forget] },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Fiche',
          fields: [
            { name: 'name', type: 'text', label: 'Nom', required: true },
            {
              type: 'row',
              fields: [
                {
                  name: 'sector',
                  type: 'select',
                  label: 'Secteur',
                  required: true,
                  options: SECTORS.map((s) => ({ label: s.title, value: s.slug })),
                },
                {
                  name: 'category',
                  type: 'text',
                  label: 'Catégorie',
                  required: true,
                  admin: { description: 'Ex. Restaurants, Cafés, Écoles, Cliniques…' },
                },
              ],
            },
            { name: 'intro', type: 'textarea', label: 'Présentation', admin: { description: 'Deux ou trois phrases factuelles.' } },
            {
              name: 'logo',
              type: 'upload',
              relationTo: 'media',
              label: 'Logo officiel',
              admin: { description: 'Entreprises et organismes seulement. Logo fourni par l’établissement ou repris de son site officiel. Affiché à côté du nom, jamais à la place d’une photo du lieu.' },
            },
            { name: 'photos', type: 'upload', relationTo: 'media', hasMany: true, label: 'Photos', admin: { description: 'La première sert de couverture.' } },
            {
              name: 'externalPhotos',
              type: 'array',
              label: 'Photos sous licence libre',
              labels: { singular: 'Photo', plural: 'Photos sous licence libre' },
              admin: { description: 'Wikimedia Commons ou autre source libre : auteur et licence obligatoires, affichés sous la photo. Utilisées après les photos DALIL.' },
              fields: [
                { name: 'url', type: 'text', label: 'Image', required: true },
                {
                  type: 'row',
                  fields: [
                    { name: 'author', type: 'text', label: 'Auteur', required: true },
                    { name: 'license', type: 'text', label: 'Licence', required: true },
                    { name: 'licenseUrl', type: 'text', label: 'Lien de la licence' },
                  ],
                },
                { name: 'page', type: 'text', label: 'Page source', required: true },
                { type: 'row', fields: [{ name: 'width', type: 'number', label: 'Largeur' }, { name: 'height', type: 'number', label: 'Hauteur' }] },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'nameAr', type: 'text', label: 'Nom en arabe' },
                { name: 'nameEn', type: 'text', label: 'Nom en anglais' },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'heritage', type: 'text', label: 'Protection patrimoniale', admin: { description: 'Ex. Patrimoine mondial de l’UNESCO, monument classé.' } },
                { name: 'inception', type: 'text', label: 'Date de création' },
                { name: 'wikipedia', type: 'text', label: 'Article Wikipédia' },
              ],
            },
            {
              name: 'facts',
              type: 'array',
              label: 'En bref (faits sourcés)',
              labels: { singular: 'Fait', plural: 'Faits' },
              admin: { description: 'Faits vrais et sourcés seulement (OpenStreetMap, Wikidata, site officiel). Affichés en pastilles sur la fiche.' },
              fields: [{ type: 'row', fields: [{ name: 'label', type: 'text', required: true, label: 'Libellé' }, { name: 'value', type: 'text', required: true, label: 'Valeur' }, { name: 'source', type: 'text', label: 'Source' }] }],
            },
          ],
        },
        {
          label: 'Localisation',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'wilaya',
                  type: 'select',
                  label: 'Wilaya',
                  options: WILAYAS.map((w) => ({ label: `${String(w.code).padStart(2, '0')} — ${w.name}`, value: String(w.code) })),
                },
                { name: 'city', type: 'text', label: 'Ville', required: true },
              ],
            },
            { name: 'place', type: 'text', label: 'Quartier / repère', admin: { description: 'Affiché sous la photo. Ex. Saïd Hamdine, Alger.' } },
            { name: 'address', type: 'text', label: 'Adresse complète' },
            {
              type: 'row',
              fields: [
                { name: 'lat', type: 'number', label: 'Latitude', min: 18, max: 38, admin: { step: 0.000001 } },
                { name: 'lng', type: 'number', label: 'Longitude', min: -9, max: 12, admin: { step: 0.000001 } },
              ],
            },
            {
              type: 'ui',
              name: 'coordsHelp',
              admin: {
                components: { Field: '@/modules/annuaire/admin/CoordsHelp#CoordsHelp' },
              },
            },
          ],
        },
        {
          label: 'Contacts & horaires',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'phone', type: 'text', access: { read: contactField }, label: 'Téléphone' },
                { name: 'whatsapp', type: 'text', access: { read: contactField }, label: 'WhatsApp' },
                { name: 'email', type: 'email', label: 'Email', access: { read: contactField } },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'website', type: 'text', label: 'Site web' },
                { name: 'instagram', type: 'text', label: 'Instagram' },
                { name: 'facebook', type: 'text', label: 'Facebook' },
              ],
            },
            { name: 'languages', type: 'select', hasMany: true, label: 'Langues parlées sur place', options: LANGUAGES.map((l) => ({ ...l })) },
            specialHoursField(),
            { name: 'messagingEnabled', type: 'checkbox', label: 'Messagerie', defaultValue: false, admin: { description: 'Les clients écrivent à l’établissement depuis la fiche ; la conversation reste dans DALIL.' } },
            {
              name: 'hours',
              type: 'array',
              label: 'Horaires',
              labels: { singular: 'Créneau', plural: 'Horaires' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'days', type: 'text', label: 'Jours', required: true, admin: { description: 'Ex. Samedi – jeudi' } },
                    { name: 'time', type: 'text', label: 'Heures', required: true, admin: { description: 'Ex. 12h – 23h, ou Fermé' } },
                  ],
                },
              ],
            },
            {
              name: 'showContacts',
              type: 'checkbox',
              label: 'Afficher les coordonnées à tous les visiteurs',
              defaultValue: false,
              admin: { description: 'Sinon, les coordonnées sont réservées aux visiteurs ayant un profil.' },
            },
          ],
        },
        verificationTab,
      ],
    },
    { name: 'contributor', type: 'text', label: 'Proposée par', admin: { position: 'sidebar', description: 'Habitant à l’origine de la fiche, s’il souhaite être cité (contribution validée).' } },
    { name: 'favorite', type: 'checkbox', label: 'Coup de cœur DALIL', defaultValue: false, index: true, admin: { position: 'sidebar', description: 'Sélection de l’équipe (carte « Nos coups de cœur »). Jamais liée à un paiement ni à un abonnement.' } },
    { name: 'score', type: 'number', label: 'Score de classement', index: true, admin: { position: 'sidebar', readOnly: true, description: 'Calculé à l’enregistrement (règle écrite dans le module annuaire). Jamais lié à un paiement.' } },
    {
      name: 'source',
      type: 'group',
      label: 'Origine de la fiche',
      admin: { position: 'sidebar' },
      fields: [
        { name: 'provider', type: 'select', label: 'Source', defaultValue: 'dalil', options: [{ label: 'Équipe DALIL', value: 'dalil' }, { label: 'Wikidata', value: 'wikidata' }, { label: 'OpenStreetMap', value: 'osm' }, { label: 'Overture Maps', value: 'overture' }, { label: 'Établissement', value: 'pro' }] },
        { name: 'externalId', type: 'text', label: 'Identifiant source', index: true },
        { name: 'url', type: 'text', label: 'Lien source' },
        { name: 'notoriety', type: 'number', label: 'Notoriété (nombre de Wikipédias)', admin: { readOnly: true } },
        { name: 'notes', type: 'textarea', label: 'Notes de source (internes, jamais publiées)', access: { read: isStaffField } },
      ],
    },
    { name: 'slug', type: 'text', label: 'Adresse de la page', unique: true, index: true, admin: { position: 'sidebar', description: 'Généré depuis le nom. /adresses/…' } },
    // Compte professionnel rattaché après une revendication acceptée (module pros). Jamais public ; administrateur seulement.
    { name: 'owner', type: 'relationship', relationTo: 'members', label: 'Compte professionnel', index: true, access: { read: isStaffField, create: isAdminField, update: isAdminField }, admin: { position: 'sidebar', description: 'Rattaché par une revendication acceptée. Sans effet sur la vérification.' } },
  ],
}
