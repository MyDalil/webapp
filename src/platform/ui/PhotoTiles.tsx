import Link from './Link'
import { Icon, iconTone } from './Icon'
import { lazyBg } from './lazyBg'

export type PhotoTileItem = { href: string; title: string; sub?: string | null; photo?: string | null; icon: string }

/** Nombre de colonnes à l’ordinateur qui laisse le moins de place vide : jamais une tuile seule sur la dernière ligne. */
const columns = (n: number, choices: number[]) => (n <= choices[0] ? Math.max(n, 3) : [...choices].sort((a, b) => ((a - (n % a)) % a) - ((b - (n % b)) % b))[0])

/**
 * Choix d’une rubrique ou d’une catégorie, dans le style de l’accueil (24 déc. 2026, demande de Rad) : photo sous un voile, titre blanc.
 * Sans photo juste : dégradé de la couleur du métier et pictogramme sur verre. Grille à l’ordinateur, ligne à glisser au téléphone (`row`).
 */
export function PhotoTiles({ items, label, row = false }: { items: PhotoTileItem[]; label: string; row?: boolean }) {
  return (
    <nav aria-label={label}>
      <ul className={`photo-tiles${row ? ' is-row' : ''}`} style={{ ['--cols' as string]: columns(items.length, row ? [6, 7, 8, 5] : [4, 6, 5, 3]) }}>
        {items.map((t) => (
          <li key={t.href}>
            <Link href={t.href} className="photo-tile" style={{ ['--ic' as string]: iconTone(t.icon) }}>
              <span className={`photo-tile-img${t.photo ? '' : ' is-icon'}`} {...lazyBg(t.photo)} aria-hidden="true" />
              <span className="photo-tile-icon" aria-hidden="true">
                <Icon name={t.icon} />
              </span>
              <b>{t.title}</b>
              {t.sub && <small>{t.sub}</small>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
