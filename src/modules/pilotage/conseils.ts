/**
 * Conseils du tableau de bord (5 déc. 2026) : règles simples, sans IA, à partir des chiffres. Chaque conseil porte la
 * demande à faire au bot (« prompt ») : l’orchestrateur prépare, Rad ou Saïd confirment. Fonction pure, testée.
 */
export type Chiffres = {
  fiches: number | null
  fichesNouvelles30j: number | null
  praticiens: number | null
  prestataires: number | null
  annonces: number | null
  membres: number | null
  membresNouveaux30j: number | null
  abonnes: number | null
  vues7j: number | null
  contacts7j: number | null
  signalements: number | null
  contributions: number | null
  annoncesAControler: number | null
  revendications: number | null
  paiements: number | null
  erreurs: number | null
  depensesAValider: number | null
  depensesMois: Record<string, number> | null
  iaDepenseMicros: number | null
  iaPlafondMicros: number
  derniereCampagneJours: number | null
  campagnesAValider: number | null
  devPrOuvertes: number | null
  recherchesSansResultat: { q: string; count: number }[]
}

export type Conseil = { priorite: number; texte: string; prompt: string; lien?: string }

const plural = (n: number, s: string, p = `${s}s`) => `${n} ${n > 1 ? p : s}`

export function conseils(c: Chiffres): Conseil[] {
  const out: Conseil[] = []
  if (c.erreurs) out.push({ priorite: 1, texte: `${plural(c.erreurs, 'erreur')} du site non résolue${c.erreurs > 1 ? 's' : ''}.`, prompt: 'Donne-moi l’état du site et les erreurs non résolues, avec la cause probable de chacune.', lien: '/admin/collections/error-logs?where%5Bresolved%5D%5Bequals%5D=false' })
  if (c.iaDepenseMicros != null && c.iaDepenseMicros >= c.iaPlafondMicros * 0.8)
    out.push({ priorite: 1, texte: `IA : ${Math.round((c.iaDepenseMicros / c.iaPlafondMicros) * 100)} % du plafond mensuel consommé.`, prompt: 'Analyse la consommation IA du mois par usage et propose comment la réduire.', lien: '/admin/collections/ai-usage' })
  if (c.signalements) out.push({ priorite: 2, texte: `${plural(c.signalements, 'signalement')} d’erreur à corriger.`, prompt: 'Traite les signalements d’erreur en attente, un par un.', lien: '/admin/collections/signalements' })
  if (c.paiements) out.push({ priorite: 2, texte: `${plural(c.paiements, 'paiement')} en attente de validation.`, prompt: 'Liste les paiements en attente avec les justificatifs.', lien: '/admin/collections/payments' })
  if (c.revendications) out.push({ priorite: 2, texte: `${plural(c.revendications, 'revendication')} de fiche en attente.`, prompt: 'Liste les revendications de fiches en attente et ce qu’il manque pour décider.', lien: '/admin/collections/claims' })
  if (c.annoncesAControler) out.push({ priorite: 3, texte: `${plural(c.annoncesAControler, 'annonce')} à contrôler.`, prompt: 'Liste les annonces à contrôler, les plus suspectes d’abord.', lien: '/admin/collections/classifieds?where%5Bstatus%5D%5Bequals%5D=pending' })
  if (c.contributions) out.push({ priorite: 3, texte: `${plural(c.contributions, 'contribution')} de visiteurs à traiter.`, prompt: 'Résume les contributions des visiteurs à traiter et propose les corrections.', lien: '/admin/collections/submissions?where%5Bstatus%5D%5Bequals%5D=new' })
  if (c.depensesAValider) out.push({ priorite: 3, texte: `${plural(c.depensesAValider, 'dépense')} préparée${c.depensesAValider > 1 ? 's' : ''} à valider.`, prompt: 'Liste les dépenses à valider.', lien: '/admin/collections/depenses?where%5Bstatut%5D%5Bequals%5D=proposee' })
  if (c.campagnesAValider) out.push({ priorite: 3, texte: `${plural(c.campagnesAValider, 'campagne')} programmée${c.campagnesAValider > 1 ? 's' : ''} à valider.`, prompt: 'Montre le calendrier marketing et les campagnes à valider.', lien: '/admin/collections/campaigns' })
  if (c.devPrOuvertes) out.push({ priorite: 3, texte: `${plural(c.devPrOuvertes, 'pull request')} de développement à relire.`, prompt: 'Liste les demandes de développement avec une pull request ouverte.', lien: '/admin/collections/demandes-dev' })
  const top = c.recherchesSansResultat.find((m) => m.count >= 3)
  if (top) out.push({ priorite: 4, texte: `« ${top.q} » cherché ${top.count} fois sans résultat (30 jours).`, prompt: `Des visiteurs cherchent « ${top.q} » sans résultat. Propose des fiches à créer ou une correction de la recherche.` })
  if (c.abonnes && (c.derniereCampagneJours == null || c.derniereCampagneJours > 30))
    out.push({ priorite: 5, texte: c.derniereCampagneJours == null ? `Aucune newsletter envoyée à ${plural(c.abonnes, 'abonné')} confirmé${c.abonnes > 1 ? 's' : ''}.` : `Dernière newsletter il y a ${c.derniereCampagneJours} jours.`, prompt: 'Prépare une newsletter avec les meilleures nouvelles fiches du mois et propose une date d’envoi.' })
  return out.sort((a, b) => a.priorite - b.priorite).slice(0, 6)
}
