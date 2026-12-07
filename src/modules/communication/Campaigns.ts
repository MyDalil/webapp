import type { CollectionAfterChangeHook, CollectionConfig, Payload, PayloadRequest, Where } from 'payload'
import { campaignKey } from '@/platform/mailing/track'
import { isAdmin, isAdminUser, isStaff } from '@/platform/access'
import { SITE, TEAM, esc, layout, send, sendBatch, unsubscribe } from '@/platform/mail'
import { renderBody } from './digest'
import { TEST_DAILY, testAddresses } from './testAddresses'

export const renderCampaign = (doc: { title: string; body: string; ctaLabel?: string | null; ctaUrl?: string | null }, footer?: string) =>
  layout(
    esc(doc.title),
    renderBody(doc.body),
    doc.ctaLabel && doc.ctaUrl ? { label: doc.ctaLabel, href: doc.ctaUrl.startsWith('/') ? `${SITE}${doc.ctaUrl}` : doc.ctaUrl } : undefined,
    footer,
  )

type CampaignDoc = { id: number; subject: string; title: string; body: string; ctaLabel?: string | null; ctaUrl?: string | null; sentAt?: string | null; cibleSources?: string | null; cibleDepuisJours?: number | null }

/** Ciblage (5 déc. 2026) : abonnés confirmés et non désinscrits ; filtre facultatif par formulaire d’origine et par date d’inscription. */
export function audienceWhere(c: Pick<CampaignDoc, 'cibleSources' | 'cibleDepuisJours'>, now = Date.now()): Where {
  const and: Where[] = [{ confirmedAt: { exists: true } }, { unsubscribedAt: { exists: false } }]
  const sources = (c.cibleSources ?? '').split(',').map((x) => x.trim()).filter(Boolean)
  if (sources.length) and.push({ source: { in: sources } })
  if (c.cibleDepuisJours && c.cibleDepuisJours > 0) and.push({ confirmedAt: { greater_than: new Date(now - c.cibleDepuisJours * 86_400_000).toISOString() } })
  return { and }
}

/**
 * Envoi unique d’une campagne à sa cible (garde `sentAt`). `scheduledAt` : envoi programmé par Resend (même jour).
 * Chaque email est suivi (email-deliveries, clé « campagne-<id>-… ») : délivrés, ouverts, cliqués, rebonds.
 */
export async function dispatchCampaign(p: Payload, doc: CampaignDoc, opts: { scheduledAt?: string; req?: PayloadRequest } = {}): Promise<number> {
  if (doc.sentAt) return 0
  const { docs } = await p.find({ collection: 'subscribers', where: audienceWhere(doc), limit: 10000, overrideAccess: true, showHiddenFields: true, req: opts.req, pagination: false })
  const messages = docs
    .filter((s) => s.unsubToken)
    .map((s) => {
      const u = unsubscribe(s.unsubToken as string)
      return { to: s.email, subject: doc.subject, html: renderCampaign(doc, u.footer), headers: u.headers, key: campaignKey(doc.id, s.email), ...(opts.scheduledAt ? { scheduledAt: opts.scheduledAt } : {}) }
    })
  const sent = await sendBatch(messages)
  await p.update({ collection: 'campaigns', id: doc.id, data: { sendNow: false, sentAt: new Date().toISOString(), recipients: sent, statutEnvoi: 'envoyee' } as never, context: { dispatching: true }, req: opts.req, overrideAccess: true })
  return sent
}

/** « Envoyer un test » → à l’équipe ; « Envoyer aux abonnés » → une seule fois, à la cible (abonnés confirmés). */
const dispatch: CollectionAfterChangeHook = async ({ doc, req, context }) => {
  if (context.dispatching) return doc
  if (doc.sendTest) {
    const html = renderCampaign(doc, 'Ceci est un envoi de test.')
    await send(TEAM, `[TEST] ${doc.subject}`, html)
    // Adresses de test au choix (7 déc. 2026) : cocher la case vaut confirmation, administrateur seulement, 20 par jour.
    const extra = isAdminUser(req.user) ? testAddresses(doc.adressesTest) : null
    if (extra?.ok && extra.list.length) {
      const { hit } = await import('@/platform/security/rateLimit')
      if (!(await hit('newsletter-test-externe', 'equipe', TEST_DAILY, 86_400))) await Promise.all(extra.list.map((a) => send(a, `[TEST] ${doc.subject}`, html)))
    }
    await req.payload.update({ collection: 'campaigns', id: doc.id, data: { sendTest: false }, context: { dispatching: true }, req, overrideAccess: true })
  }
  if (doc.sendNow && !doc.sentAt) await dispatchCampaign(req.payload, doc, { req })
  return doc
}

export const Campaigns: CollectionConfig = {
  slug: 'campaigns',
  labels: { singular: 'Newsletter', plural: 'Envois newsletter' },
  admin: {
    group: 'Boîte de réception',
    useAsTitle: 'subject',
    defaultColumns: ['subject', 'statutEnvoi', 'programmeeLe', 'sentAt', 'recipients'],
    description: 'Rédigez, envoyez-vous un test, puis envoyez aux abonnés confirmés. Offre Resend gratuite : 100 emails par jour au maximum.',
  },
  access: { read: isStaff, create: isStaff, update: isStaff, delete: isAdmin },
  hooks: { afterChange: [dispatch] },
  fields: [
    { name: 'subject', type: 'text', label: 'Objet de l’email', required: true },
    { name: 'title', type: 'text', label: 'Titre', required: true },
    { name: 'body', type: 'textarea', label: 'Texte', required: true, admin: { description: 'Une ligne vide sépare les paragraphes. Une ligne [[carte|…]] devient une carte avec photo et liens (fiche, itinéraire) ; la supprimer retire la carte.', rows: 12 } },
    {
      type: 'row',
      fields: [
        { name: 'ctaLabel', type: 'text', label: 'Bouton (texte)' },
        { name: 'ctaUrl', type: 'text', label: 'Bouton (lien)', admin: { description: 'Ex. /annuaire ou https://…' } },
      ],
    },
    { name: 'sendTest', type: 'checkbox', label: 'Envoyer un test à salam@mydalil.com à l’enregistrement', admin: { position: 'sidebar' } },
    {
      name: 'adressesTest',
      type: 'textarea',
      label: 'Adresses de test',
      validate: (v: unknown) => {
        const r = testAddresses(typeof v === 'string' ? v : '')
        return r.ok || r.error
      },
      admin: { position: 'sidebar', rows: 3, description: '5 au plus (Gmail, Outlook, Yahoo, mail-tester…). Reçoivent aussi le test quand un administrateur coche la case ci-dessus. Le bot y range les adresses en attente de confirmation.' },
    },
    {
      name: 'sendNow',
      type: 'checkbox',
      label: 'Envoyer aux abonnés à l’enregistrement',
      access: { update: ({ req }) => isAdminUser(req.user), create: ({ req }) => isAdminUser(req.user) },
      admin: { position: 'sidebar', description: 'Réservé aux administrateurs. Envoi unique et définitif.', condition: (data) => !data?.sentAt },
    },
    { name: 'sentAt', type: 'date', label: 'Envoyée le', admin: { position: 'sidebar', readOnly: true, date: { displayFormat: 'd MMMM yyyy HH:mm' } } },
    { name: 'recipients', type: 'number', label: 'Destinataires', admin: { position: 'sidebar', readOnly: true } },
    {
      name: 'statutEnvoi',
      type: 'select',
      defaultValue: 'brouillon',
      index: true,
      label: 'Étape',
      admin: { position: 'sidebar', description: 'Programmée par l’IA : « À valider » jusqu’au clic de Rad ou Saïd.' },
      options: [
        { label: 'Brouillon', value: 'brouillon' },
        { label: 'À valider', value: 'a-valider' },
        { label: 'Programmée', value: 'programmee' },
        { label: 'Envoyée', value: 'envoyee' },
        { label: 'Annulée', value: 'annulee' },
      ],
    },
    { name: 'programmeeLe', type: 'date', index: true, label: 'Envoi prévu le', admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy HH:mm' } } },
    {
      type: 'collapsible',
      label: 'Cible (abonnés confirmés)',
      admin: { initCollapsed: true },
      fields: [
        { name: 'cibleSources', type: 'text', label: 'Formulaires d’origine', admin: { description: 'Séparés par des virgules (ex. website). Vide : tous les abonnés confirmés.' } },
        { name: 'cibleDepuisJours', type: 'number', min: 1, label: 'Inscrits depuis (jours)', admin: { description: 'Vide : tous, quelle que soit la date d’inscription.' } },
      ],
    },
  ],
}
