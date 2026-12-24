import 'server-only'
import type { ActionContext, ActionDef } from '@/platform/actions/types'
import { ActionError } from '@/platform/actions/run'
import { OUTILS } from './DemandesDev'
import { LABEL, LABEL_EN_COURS, addLabel, commentIssue, devBranch, issueBody, issueMarker } from './github'
import { claim, deliver, launch, list, propose, reportBlock, reserveTicket, resume, waitingForMac, type Demande, type Proposal } from './queue'

const staffOf = (ctx: ActionContext) => {
  if (ctx.principal.kind !== 'staff') throw new ActionError('forbidden', 'Réservé à l’équipe DALIL.')
  return ctx.principal
}

const idField = { type: 'integer', minimum: 1, maximum: 2147483647 }
const parField = { type: 'string', enum: OUTILS.map((o) => o.value) }
const tentativeField = { ...idField, description: 'Numéro reçu dans demande.tentative. Obligatoire après une reprise.' }
const metadata = (d: Demande) => ({
  id: d.id, statut: d.statut, prisePar: d.prisePar, issue: d.issueUrl, pr: d.prUrl, attenteMac: waitingForMac(d),
  blocage: d.blocage, tentative: d.tentativeDev, branche: devBranch(d.id),
})
const view = (d: Demande) => ({ ...metadata(d), titre: d.titre, description: d.description, criteres: d.criteres })
const result = (doc: Demande, rejoue: boolean, summary: string, prochaineAction: string, cause?: string) => ({
  ok: !cause, ordre: `dev-${doc.id}`, etat: cause ? 'bloqué' : 'réussi', rejoue, summary,
  demande: view(doc), prochaineAction, ...(cause ? { cause } : {}),
})
const causes = {
  agent: 'L’agent n’a pas pu terminer. Vérifiez son journal avant de le relancer.',
  tests: 'Tests en échec. Corrigez la branche de travail avant livraison.',
  acces: 'Accès interrompu. Reconnectez l’outil et vérifiez ses droits.',
  annulation: 'Traitement annulé. Vérifiez la branche et reprenez le travail existant.',
  timeout: 'Délai dépassé. Vérifiez la branche et la pull request avant de reprendre.',
}

export const devActions: ActionDef[] = [
  {
    name: 'proposer_developpement',
    title: 'Proposer un développement',
    description: 'Décrit un changement de code utile, le résultat attendu et les critères d’acceptation. Rien n’est lancé avant validation de Rad ou Saïd. Réutiliser la même clé et le même contenu en cas de nouvelle tentative.',
    module: 'platform',
    access: 'staff',
    readOnly: false,
    input: {
      type: 'object',
      required: ['titre', 'description'],
      properties: {
        titre: { type: 'string', minLength: 5, maxLength: 120 },
        description: { type: 'string', minLength: 20, maxLength: 6000 },
        criteres: { type: 'string', maxLength: 3000, description: 'Critères d’acceptation, un par ligne.' },
        cleIdempotence: { type: 'string', maxLength: 128, description: 'Facultative. Par défaut, le même contenu pour le même compte retrouve sa demande. Nouvelle clé pour un nouvel ordre volontairement identique.' },
      },
    },
    run: async (i: Proposal, ctx) => {
      const me = staffOf(ctx)
      const { doc, rejoue } = await propose(i, me.userId, `${me.name} (${ctx.channel})`)
      const waiting = doc.statut === 'proposee' && !doc.marker
      return {
        ...result(doc, rejoue, `Demande n° ${doc.id} · ${doc.statut} · ${doc.titre}`, waiting ? 'Faire valider le lancement par Rad ou Saïd.' : 'Consulter son avancement.'),
        ...(waiting ? { aConfirmer: { name: 'lancer_developpement', input: { id: doc.id }, titre: `Lancer le développement « ${doc.titre} »` } } : {}),
      }
    },
  },
  {
    name: 'lancer_developpement',
    title: 'Lancer un développement',
    description: `Après validation de Rad ou Saïd, ouvre une seule issue GitHub « ${LABEL} ». Le besoin reste dans la file privée. En cas de retour incertain, réessayer avec le même identifiant.`,
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', required: ['id'], properties: { id: idField } },
    run: async (i: { id: number }) => {
      const { doc, rejoue, cause } = await launch(i.id)
      if (waitingForMac(doc)) return {
        ok: true, etat: 'en cours', ordre: `dev-${doc.id}`, rejoue, demande: metadata(doc), attenteMac: true,
        summary: `Demande n° ${doc.id} validée. Sur le Mac, dites à Codex ou Claude Code « Traite la demande MyDalil n° ${doc.id} avec le relais local ».`,
        prochaineAction: 'Dans le dossier MyDalil, demandez à votre IA de traiter cette demande avec le relais local.',
      }
      const problem = cause ?? (doc.statut === 'refusee' ? 'Demande refusée.' : !doc.issue ? 'Demande sans issue vérifiée.' : undefined)
      if (problem) {
        const next = doc.statut === 'refusee' || cause?.startsWith('Contenu modifié') ? 'Vérifier la demande à approuver.' : `Vérifier GitHub puis reprendre le lancement n° ${doc.id} sans créer de nouvelle demande.`
        return result(doc, rejoue, `Demande n° ${doc.id} bloquée. ${problem} ${next}`, next, problem)
      }
      return result(doc, rejoue, `Demande n° ${doc.id} · ${doc.statut} · ${doc.issueUrl}`, doc.statut === 'a-coder' ? 'Prendre la demande avant de coder.' : 'Consulter son avancement.')
    },
  },
  {
    name: 'reserver_ticket_dev',
    title: 'Réserver une issue au relais Mac',
    description: 'MCP du relais Mac uniquement. Indiquer l’identifiant numérique du compte GitHub connecté. Créer une issue a-coder uniquement si ok=true, rejoue=false et ticket présent. Rappeler ensuite cet outil pour vérifier le rapprochement, sans seconde création.',
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', required: ['id', 'auteur'], properties: { id: idField, auteur: { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER } } },
    run: async (i: { id: number; auteur: number }, ctx) => {
      if (ctx.channel !== 'mcp' || !ctx.confirmed || ctx.agent)
        throw new ActionError('forbidden', 'Réservé au relais MCP autorisé.')
      const { doc, rejoue, ticket, cause } = await reserveTicket(i.id, i.auteur)
      const problem = cause ?? (doc.statut === 'refusee' ? 'Demande refusée.' : undefined)
      return {
        ok: !problem, ordre: `dev-${doc.id}`, etat: problem ? 'bloqué' : ticket ? 'en cours' : 'réussi', rejoue,
        demande: metadata(doc), ...(ticket ? { ticket } : {}), ...(problem ? { cause: problem } : {}),
        summary: `Demande n° ${doc.id} · ${problem ?? (ticket ? 'issue réservée au relais Mac' : doc.statut)}`,
        prochaineAction: ticket ? 'Créer une seule issue a-coder avec ce ticket puis rappeler cet outil.' : 'Vérifier l’issue existante sans en créer une autre.',
      }
    },
  },
  {
    name: 'demandes_developpement',
    title: 'Demandes de développement',
    description: 'Consulter les demandes et l’état du suivi GitHub. Un outil qui code doit appeler prendre_demande_dev sur la plus ancienne demande « a-coder » avant toute exécution.',
    module: 'platform',
    access: 'admin',
    readOnly: true,
    input: { type: 'object', properties: { statut: { type: 'string', enum: ['ouvertes', 'proposee', 'a-coder', 'en-cours', 'pr-ouverte', 'terminee', 'refusee', 'toutes'] } } },
    run: async (i: { statut?: string }, ctx) => {
      // Le profil de l’agent ne lit aucun texte libre de tiers avant la prise atomique.
      const scoped = 'oauthScope' in ctx.principal && ctx.principal.oauthScope === 'mcp:dev'
      const docs = await list(i.statut ?? 'ouvertes', scoped)
      return {
        ok: true, etat: 'réussi',
        summary: docs.length ? docs.map((d) => `n° ${d.id} · ${d.statut}${scoped ? '' : ` · ${d.titre}`}${d.blocage ? ` · blocage ${d.blocage}` : ''}${d.prUrl ? ` · ${d.prUrl}` : ''}`).join('\n') : 'Aucune demande.',
        demandes: docs.map((d) => {
          if (scoped || waitingForMac(d)) return metadata(d)
          if (d.statut === 'proposee' && d.marker && d.auteur && !d.issue)
            return { ...metadata(d), marqueurPublic: issueMarker(d.id, d.marker), auteurGithub: d.auteur }
          return view(d)
        }),
      }
    },
  },
  {
    name: 'prendre_demande_dev',
    title: 'Prendre une demande de développement',
    description: 'Réserve une demande approuvée. Coder uniquement si ok=true, rejoue=false et consignes présentes. Un rejeu ne donne pas une seconde autorisation de coder.',
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', required: ['id', 'par'], properties: { id: idField, par: parField, tentative: tentativeField } },
    run: async (i: { id: number; par: string; tentative?: number }, ctx) => {
      const { doc, rejoue } = await claim(i.id, i.par, staffOf(ctx).userId, i.tentative)
      if (rejoue) return result(doc, true, `Demande n° ${doc.id} déjà prise. Aucun nouveau lancement.`, 'Vérifier le travail en cours.')
      await addLabel(doc.issue, LABEL_EN_COURS)
      return {
        ...result(doc, false, `Demande n° ${doc.id} prise par ${i.par}.`, `Utiliser la branche ${devBranch(doc.id)} depuis preview et toute PR existante. Citer la tentative ${doc.tentativeDev}.`),
        consignes: issueBody(doc),
      }
    },
  },
  {
    name: 'signaler_blocage_dev',
    title: 'Signaler un blocage de développement',
    description: 'Après prise, signaler une interruption pour prévenir l’équipe. Aucun journal, secret ou texte libre.',
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', required: ['id', 'cause'], properties: { id: idField, cause: { type: 'string', enum: Object.keys(causes) }, tentative: tentativeField } },
    run: async (i: { id: number; cause: keyof typeof causes; tentative?: number }, ctx) => {
      const { doc, rejoue } = await reportBlock(i.id, i.cause, staffOf(ctx).userId, i.tentative)
      const next = `${causes[i.cause]} Puis utiliser reprendre_demande_dev pour la tentative ${doc.tentativeDev}.`
      return result(doc, rejoue, `Demande n° ${doc.id} bloquée. ${next}`, next, i.cause)
    },
  },
  {
    name: 'reprendre_demande_dev',
    title: 'Reprendre un développement bloqué',
    description: 'Rad ou Saïd peuvent remettre en file après un blocage signalé ou une heure sans activité. Vérifier l’arrêt du précédent agent. Il faut prendre à nouveau la demande avec sa nouvelle tentative, sans changer de branche.',
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', required: ['id', 'tentative'], properties: { id: idField, tentative: tentativeField } },
    run: async (i: { id: number; tentative: number }, ctx) => {
      if (ctx.agent || ctx.channel === 'cron' || (ctx.channel !== 'admin' && !ctx.confirmed) ||
        ('oauthScope' in ctx.principal && ctx.principal.oauthScope === 'mcp:dev'))
        throw new ActionError('forbidden', 'Reprise réservée à la décision explicite d’un propriétaire.')
      const { doc, rejoue } = await resume(i.id, i.tentative)
      return {
        ok: true, ordre: `dev-${doc.id}`, etat: 'en cours', rejoue, demande: metadata(doc),
        summary: `Demande n° ${doc.id} remise en file, tentative ${doc.tentativeDev}.`,
        prochaineAction: `Prendre la tentative ${doc.tentativeDev} et réutiliser la branche ${devBranch(doc.id)}.`,
      }
    },
  },
  {
    name: 'livrer_demande_dev',
    title: 'Livrer une demande de développement',
    description: 'Rattache la seule pull request de la demande prise, dans le dépôt configuré depuis sa branche dédiée vers preview. La fusion reste soumise à revue.',
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', required: ['id', 'pr'], properties: { id: idField, pr: { type: 'string', maxLength: 300, pattern: '^https://github\\.com/.+/pull/\\d+$' }, tentative: tentativeField } },
    run: async (i: { id: number; pr: string; tentative?: number }, ctx) => {
      const { doc, rejoue } = await deliver(i.id, i.pr, staffOf(ctx).userId, i.tentative)
      if (!rejoue && doc.issue) await commentIssue(doc.issue, `Pull request : ${i.pr}`)
      return result(doc, rejoue, `Demande n° ${doc.id} · ${doc.statut} · ${i.pr}`, 'Vérifier la CI et la prévisualisation avant la revue.')
    },
  },
]
