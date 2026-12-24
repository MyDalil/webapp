import type { ReactNode } from 'react'
import Link from './Link'
import { Icon, iconTone } from './Icon'

/**
 * Ligne unique de toutes les listes (24 déc. 2026, demande de Rad : plus aucune grosse case) : pictogramme ou photo, nom, métier et
 * ville, un détail, puis l’action. Même dessin que les résultats de recherche (`.rl`, exemple validé le 23 déc.).
 */
export function Line({ href, icon, photo, title, tag, type, detail, children }: { href: string; icon: string; photo?: string | null; title: string; tag?: string | null; type: ReactNode; detail?: ReactNode; children?: ReactNode }) {
  return (
    <article className="rl">
      <span className="rl-icon" style={{ ['--ic' as string]: iconTone(icon) }} aria-hidden="true">
        <Icon name={icon} />
        {photo && <span className="rl-photo" style={{ backgroundImage: `url("${photo}")` }} />}
      </span>
      <Link className="rl-main" href={href}>
        <h3>
          <bdi>{title}</bdi>
        </h3>
        <p className="rl-type">
          {tag && <span className="rl-tag">{tag}</span>}
          {type}
        </p>
        {detail && <p>{detail}</p>}
      </Link>
      {children && <span className="rl-actions">{children}</span>}
    </article>
  )
}
