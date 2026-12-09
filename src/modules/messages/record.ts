import 'server-only'
import { payload } from '@/platform/http'
import { SITE, esc, layout, send } from '@/platform/mail'
import { notifyStaff } from '@/platform/telegram/notify'
import { stripInvisible } from '@/platform/security/untrusted'

const KIND_LABEL = {
  contribution: 'Nouvelle contribution',
  application: 'Nouvelle candidature professionnelle',
  contact: 'Nouvelle demande de contact',
  feedback: 'Nouvel avis',
  diagnostic: 'Nouveau parcours personnalisé',
  report: 'Annonce signalée',
} as const

/**
 * Enregistre une demande, alerte l’équipe (Telegram) et accuse réception à l’expéditeur.
 * L’accusé de réception part seulement si `ack` est vrai (humain confirmé ou compte connecté avec cet email) :
 * sinon un robot ferait envoyer par DALIL des emails à des inconnus (bombardement d’emails, réputation Resend).
 */
export async function record(kind: keyof typeof KIND_LABEL, subject: string, data: unknown, email?: string, session?: string, opts: { ack?: boolean } = {}) {
  const p = await payload()
  const doc = await p.create({
    collection: 'submissions',
    data: { kind, status: 'new', subject: subject.slice(0, 200) || kind, data: data as never, email: email || undefined, session },
    overrideAccess: true,
  })
  const admin = `${SITE}/admin/collections/submissions/${doc.id}`
  // Alerte Telegram seule (9 déc. 2026, décision de Rad : email réservé à l’urgent). Texte du tiers nettoyé et tronqué.
  await notifyStaff(`📥 ${KIND_LABEL[kind]}\n${stripInvisible(subject).slice(0, 120)}${email ? `\nDe : ${stripInvisible(email).slice(0, 120)}` : ''}\n${admin}`)
  if (email && opts.ack && (kind === 'contribution' || kind === 'application')) {
    const what = kind === 'contribution' ? 'votre contribution' : 'votre candidature'
    await send(
      email,
      `DALIL a bien reçu ${what}`,
      layout(
        `Merci, nous avons bien reçu ${what}.`,
        `<p>« ${esc(subject)} »</p><p>L’équipe MyDalil vérifie chaque envoi avant toute publication. Vous recevrez le résultat de la vérification par email.</p>`,
      ),
    )
  }
  return doc.id
}
