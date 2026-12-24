import { serverTx, withLang } from '@/platform/i18n/site'
import { pageMetadata } from '@/platform/seo/pages'
import Link from '@/platform/ui/Link'
import { Legacy } from '@/modules/contenus/ui'
import { HeadPhoto } from '@/platform/ui/HeadPhoto'

export const generateMetadata = pageMetadata('/label')

const PILLARS = [
  ['01', 'Qualité de service', 'Accueil, rapidité, constance et considération.'],
  ['02', 'Expérience client', 'Confort, ambiance, accessibilité et clarté.'],
  ['03', 'Conformité & hygiène', 'Propreté, sanitaires et maîtrise opérationnelle.'],
  ['04', 'Valeur réelle', 'Qualité des produits, quantité et justesse des prix.'],
  ['05', 'Impact local', 'Originalité, ancrage et contribution au territoire.'],
]

function LabelPage() {
  const tx = serverTx()
  return (
    <>
      <section className="excellence-hero container">
        <HeadPhoto photo={'djamaa'} />
        <div className="excellence-copy">
          <p className="eyebrow gold">{tx('Qualité · Confiance · Algérie')}</p>
          <h1>{tx('Le label indépendant qui distingue l’excellence.')}</h1>
          <p>{tx('DALIL Excellence valorisera les établissements dont la qualité est remarquable, constante et vérifiée sur le terrain.')}</p>
          <div className="button-row">
            <a className="button primary" href="#methode">
              {tx('Découvrir la méthode')}
            </a>
            <Link className="button outline" href="/annuaire">
              {tx('Voir les établissements')}
            </Link>
          </div>
        </div>
        <div className="seal-wrap">
          <div className="seal">
            <span>DALIL</span>
            <strong>{tx('Excellence')}</strong>
            <i>{tx('QUALITÉ INDÉPENDANTE')}</i>
          </div>
        </div>
      </section>
      <section className="section container" id="methode">
        <div className="section-head">
          <div>
            <p className="eyebrow">{tx('Une méthode exigeante')}</p>
            <h2>{tx('Cinq piliers, une décision indépendante.')}</h2>
            <p>{tx('L’abonnement professionnel ne donne aucun droit au label.')}</p>
          </div>
        </div>
        <div className="pillar-grid">
          {PILLARS.map(([n, t, c]) => (
            <article className="pillar" key={n}>
              <span>{n}</span>
              <h3>{tx(t)}</h3>
              <p>{tx(c)}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="independence-banner">
        <div className="container">
          <div>
            <p className="eyebrow gold">{tx('Principe essentiel')}</p>
            <h2>{tx('Le label ne s’achète pas.')}</h2>
          </div>
          <p>{tx('Il est attribué après une évaluation documentée, peut être suspendu et fait l’objet de contrôles réguliers.')}</p>
        </div>
      </section>
      <Legacy route="/label" skip={['subpage-hero']} />
    </>
  )
}

export default withLang(LabelPage)
