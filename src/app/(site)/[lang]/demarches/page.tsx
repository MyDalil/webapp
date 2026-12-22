import { LOCALE } from '@/platform/shell/dashboard/textCore'
import { pageLang, serverTx } from '@/platform/i18n/site'
import { pageMetadata } from '@/platform/seo/pages'
import Link from '@/platform/ui/Link'
import { searchPlaces } from '@/modules/annuaire'
import { DEMARCHES, GUIDE_VISUALS, OFFICIAL_SITES, OFFICIAL_SITES_CHECKED, THEMES, listPlatforms, themesWithContent } from '@/modules/contenus'
import { offerState, packsByGuide } from '@/modules/accompagnement'
import { SoonButton, Transparency, Why } from '@/modules/accompagnement/ui'
import { NearMe } from '@/modules/recherche/ui'
import { GUIDES } from '@/platform/referentiel/catalog'
import { PHOTOS, type PhotoKey } from '@/platform/referentiel/photos'
import { DEMARCHES_ENTRIES } from '@/platform/shell/nav'
import { Icon, IconLabel } from '@/platform/ui/Icon'
import { ParallaxBand, SectionHead, TileCarousel, XpHero, type Tile } from '@/platform/ui/Xp'
import { MicButton } from '@/platform/ui/MicButton'
import { ThemeRails } from '@/modules/contenus/ui'
import { withSectionGate } from '@/platform/ui/SectionGate'

export const generateMetadata = pageMetadata('/demarches')
export const revalidate = 604800 // 7 jours : la publication rafraîchit déjà la page à la demande (offre gratuite Vercel)

/** Photo de chaque entrée « essentielle » : seulement une photo qui montre le sujet. */
const ESSENTIAL_PHOTO: Record<string, PhotoKey | undefined> = {
  'Documents & papiers': 'grande-poste-jour',
  Administrations: 'grande-poste',
  'Créer son entreprise': 'epices',
  'S’installer depuis l’étranger': 'alger-mer',
  'Ambassades & consulats': 'ambassade',
  'Urgences & contacts utiles': 'protection-civile',
}
const ICON: Record<string, string> = { file: 'file', building: 'building', briefcase: 'briefcase', plane: 'home', flag: 'building', phone: 'health' }
const GUIDE_ORDER = ['documents-et-demarches', 'preparer-son-installation', 'travail-et-entreprise', 'budget-et-banque', 'logement', 'ecole-et-famille', 'sante', 'transport', 'internet-et-telecoms', 'choisir-sa-ville']
const HELP = [
  { title: 'Quoi faire, dans quel ordre', text: 'Chaque guide découpe la démarche en étapes simples, avec ses sources officielles.' },
  { title: 'Les pièces à préparer', text: 'La liste des documents à réunir avant de vous déplacer ou de remplir un formulaire.' },
  { title: 'Où aller', text: 'Le site officiel pour le faire en ligne, ou l’administration la plus proche de chez vous.' },
]
const photo = (k?: PhotoKey) => (k ? PHOTOS[k] : null)

/** Rubrique Démarches au format de l’accueil : diaporama, grandes tuiles photo en carrousel, bande parallaxe. */
async function Demarches() {
  const tx = serverTx()
  const entries = await Promise.all(
    DEMARCHES_ENTRIES.map(async ([href, icon, title, sub]) => {
      const u = new URL(href, 'https://www.mydalil.com')
      const category = u.searchParams.get('category')
      const sector = u.pathname.split('/')[2]
      const r = category && sector ? await searchPlaces({ sector, category }, 1) : null
      return { href, icon: ICON[icon] ?? 'file', title, sub, count: r?.total ?? null }
    }),
  )
  const packs = await packsByGuide()
  const [platforms, filled] = await Promise.all([listPlatforms(), themesWithContent()])
  // Thèmes avec des démarches ; tant que la base est vide, tous les thèmes restent visibles (pages d’attente).
  const themes = filled.size ? THEMES.filter((t) => filled.has(t.key)) : THEMES
  const open = (await offerState()).mode === 'ouvert'

  const slides = (['grande-poste', 'passeport', 'ferry', 'alger-mer'] as PhotoKey[]).map((k) => ({ src: PHOTOS[k].src, title: tx(PHOTOS[k].alt), place: tx('Démarches'), href: '/demarches', credit: PHOTOS[k].credit }))
  const phares: Tile[] = DEMARCHES.map((d) => {
    const pack = packs.get(`/demarches/${d.slug}`)
    return {
      href: `/demarches/${d.slug}`,
      title: tx(d.short),
      sub: tx(d.where),
      chip: tx('Guide gratuit'),
      photo: d.image,
      icon: d.icon,
      footer: (
        <>
          <Link href={`/demarches/${d.slug}#guide`} className="sr-pill">
            <IconLabel label={tx('Guide gratuit')} icon="book" />
          </Link>
          {pack &&
            (open ? (
              <Link href={`/accompagnement/${pack}`} className="sr-pill is-primary" aria-label={tx('Pack Accompagnement Premium : {short}', { short: tx(d.short) })}>
                <IconLabel label={tx('Se faire accompagner')} icon="users" />
              </Link>
            ) : (
              <SoonButton label={tx('Pack')} />
            ))}
        </>
      ),
    }
  })
  const essentials: Tile[] = entries.map((e) => ({ href: e.href, title: e.title, sub: e.count ? `${tx(e.sub)} · ${tx('{n} adresses', { n: e.count.toLocaleString('fr-FR') })}` : e.sub, photo: photo(ESSENTIAL_PHOTO[e.title])?.src, icon: e.icon }))
  const guides: Tile[] = GUIDE_ORDER.map((s) => GUIDES.find((g) => g.slug === s))
    .filter((g): g is (typeof GUIDES)[number] => Boolean(g))
    .map((g) => ({ href: `/guides/${g.slug}`, title: g.title, sub: g.summary, chip: tx(g.category), photo: photo(GUIDE_VISUALS[g.slug]?.photo)?.src, icon: GUIDE_VISUALS[g.slug]?.icon ?? 'file' }))
  const band = PHOTOS.casbah

  return (
    <div className="xp">
      <XpHero slides={slides} eyebrow={tx('Démarches')} title={<>{tx('Vos démarches,')}{' '}<em className="hub-accent">{tx('sans stress')}</em>.</>} lead={tx('Quoi faire, quelles pièces préparer, où aller : étape par étape, avec les sources officielles.')}>
        <form action="/recherche" className="dm-search" role="search">
          <Icon name="search" />
          <input name="q" type="search" placeholder={tx('Que voulez-vous faire ? Ex. renouveler mon passeport')} aria-label={tx('Que voulez-vous faire ?')} />
          <MicButton />
          <button type="submit" className="dm-search-go">{tx('Rechercher')}</button>
        </form>
        <ThemeRails themes={themes} lead={<NearMe text="administration" label={tx('Autour de moi')} className="theme-chip" />} />
      </XpHero>


      <section className="section section-tint">
        <SectionHead eyebrow={tx('Démarches phares')} title={tx('Les plus demandées, pas à pas.')} text={tx('Pièces, coûts, délais et guichets, vérifiés sur les sources officielles.')} />
        <TileCarousel label={tx('Démarches phares')} tiles={phares} />
        {packs.size > 0 && (
          <div className="container xp-narrow">
            <Transparency />
          </div>
        )}
      </section>

      <ParallaxBand photo={band.src} credit={band.credit} eyebrow={tx('Comment DALIL vous aide')} title={tx('Moins d’allers-retours, plus de clarté.')} text={tx('Trois étapes pour préparer votre dossier sans perdre de temps.')}>
        <ol className="xp-steps">
          {HELP.map((h, i) => (
            <li key={h.title}>
              <span className="xp-step-n">{i + 1}</span>
              <b>{tx(h.title)}</b>
              <small>{tx(h.text)}</small>
            </li>
          ))}
        </ol>
      </ParallaxBand>

      <section className="section">
        <SectionHead eyebrow={tx('Les essentiels')} title={tx('Les bons interlocuteurs.')} text={tx('Mairies, daïras, consulats et services publics : à qui s’adresser.')} />
        <TileCarousel label={tx('Les essentiels')} tiles={essentials} />
      </section>

      <section className="section section-tint" id="guides">
        <SectionHead
          eyebrow={tx('Guides pratiques')}
          title={tx('Tout préparer, sujet par sujet.')}
          text={tx('Logement, école, santé, travail : un guide par sujet.')}
          action={
            <Link className="button outline" href="/guides">
              {tx('Tous les guides')}
            </Link>
          }
        />
        <TileCarousel label={tx('Guides pratiques')} tiles={guides} />
      </section>

      <section className="section container xp-narrow">
        <Link href="/demarches/consulats" className="op-band">
          <span className="dm-cat-icon is-sable" aria-hidden="true">
            <Icon name="building" />
          </span>
          <span>
            <b>{tx('Ambassades et consulats d’Algérie')}</b>
            <small>{tx('Le poste qui couvre votre ville : adresse, contacts, site officiel et services en ligne.')}</small>
          </span>
          <span className="sr-chev" aria-hidden="true">›</span>
        </Link>
        <div className="sr-group">
          <h2>{tx('Faire ses démarches en ligne')}</h2>
          <p className="section-lead">{tx('Les sites officiels de l’État, gratuits. Relevés le')}{' '}{new Date(platforms[0]?.sources?.[0]?.checked ?? OFFICIAL_SITES_CHECKED).toLocaleDateString(LOCALE[pageLang()], { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
          <ul className="sr-list">
            {(platforms.length ? platforms.map((p) => ({ need: tx(p.name), what: (p.services ?? []).map((x) => tx(x.text.replace(/\s*\(https?:[^)]*\)/, ''))).slice(0, 6).join(', ') || tx(p.organisme ?? ''), site: p.organisme ? tx(p.organisme) : p.url.replace(/^https?:\/\//, '').replace(/\/.*$/, ''), url: p.url, source: p.sources?.[0]?.title ?? '' })) : OFFICIAL_SITES).map((s) => (
              <li key={s.need}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="sr-row is-wrap" title={tx('Source de l’adresse : {source}', { source: s.source })}>
                  <span className="sr-icon" aria-hidden="true">
                    <Icon name="check" />
                  </span>
                  <span className="sr-text">
                    <b>{tx(s.need)}</b>
                    <small>
                      {tx(s.what)} <span className="sr-site">{s.site} ↗</span>
                    </small>
                  </span>
                  <span />
                  <span className="sr-chev" aria-hidden="true">›</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="sr-note">{tx('Les démarches se font gratuitement sur les sites de l’État. Seul dzds.dz est le portail officiel (pas les variantes en .com ou .online). DALIL ne vous demande jamais vos identifiants ni vos codes.')}</p>
        </div>
        {packs.size > 0 && <Why />}
        <p className="sr-note">
          {tx('Une démarche manque, ou une information a changé ?')}{' '}<Link href="/feedback">{tx('Dites-le-nous')}</Link>.
        </p>
      </section>
    </div>
  )
}

export default withSectionGate(Demarches, () => '/demarches')
