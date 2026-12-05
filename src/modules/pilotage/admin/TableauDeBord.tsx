import type { Payload } from 'payload'
import { isTeam } from '@/platform/shell/admin/accueil'
import { conseils } from '../conseils'
import { gatherChiffres, money } from '../tableau'
import { Demander } from './Demander'

/**
 * Chiffres clés et conseils (5 déc. 2026), sous « À faire aujourd’hui » dans /admin. Mêmes chiffres que l’action
 * `tableau_de_bord` (Telegram, IA). « Demander à DALIL » remplit la barre de conversation : l’IA prépare, l’équipe confirme.
 */
const fmt = (v: number | null) => (v == null ? '—' : new Intl.NumberFormat('fr-FR').format(v))

export async function TableauDeBord({ payload, user }: { payload: Payload; user?: unknown }) {
  if (!isTeam(user)) return null
  const c = await gatherChiffres(payload)
  const list = conseils(c)
  const ia = c.iaDepenseMicros == null ? '—' : `${(c.iaDepenseMicros / 1_000_000).toFixed(2)} $`
  const cards: { label: string; value: string; sub?: string; href?: string }[] = [
    { label: 'Fiches publiées', value: fmt(c.fiches), sub: c.fichesNouvelles30j == null ? undefined : `+${fmt(c.fichesNouvelles30j)} en 30 jours`, href: '/admin/collections/places' },
    { label: 'Vues des fiches (7 j)', value: fmt(c.vues7j), sub: c.contacts7j == null ? undefined : `${fmt(c.contacts7j)} contacts`, href: '/admin/collections/metrics-daily' },
    { label: 'Membres', value: fmt(c.membres), sub: c.membresNouveaux30j == null ? undefined : `+${fmt(c.membresNouveaux30j)} en 30 jours`, href: '/admin/collections/members' },
    { label: 'Abonnés newsletter', value: fmt(c.abonnes), sub: c.derniereCampagneJours == null ? 'Aucun envoi' : `Dernier envoi il y a ${c.derniereCampagneJours} j`, href: '/admin/collections/campaigns' },
    { label: 'Dépenses du mois', value: money(c.depensesMois) === 'à vérifier' ? '—' : money(c.depensesMois), sub: `IA ${ia} / ${(c.iaPlafondMicros / 1_000_000).toFixed(0)} $${c.depensesAValider ? ` · ${c.depensesAValider} à valider` : ''}`, href: '/admin/collections/depenses' },
  ]
  return (
    <section className="ae" aria-label="Chiffres clés">
      <div className="ae-grid">
        {cards.map((k) => (
          <a key={k.label} className="ae-card" href={k.href}>
            <h3>{k.label}</h3>
            <span className="ae-num">{k.value}</span>
            {k.sub ? <small>{k.sub}</small> : null}
          </a>
        ))}
        <div className="ae-card ae-full">
          <h3>Conseils</h3>
          {list.length ? (
            <ul className="ae-rows">
              {list.map((x) => (
                <li key={x.texte} className="ae-tip">
                  <span>{x.texte}</span>
                  <Demander prompt={x.prompt} />
                </li>
              ))}
            </ul>
          ) : (
            <small>Rien d’urgent.</small>
          )}
        </div>
      </div>
    </section>
  )
}
