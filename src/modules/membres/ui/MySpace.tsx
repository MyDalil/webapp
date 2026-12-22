'use client'

import { useTx } from '@/platform/ui/text'
import Link from '@/platform/ui/Link'
import { useState, type FormEvent } from 'react'
import { toast } from '@/platform/shell/toast'

type Fav = { id: number; itemType: string; itemKey: string; label: string; path: string }
export type SpaceView = {
  profile: { territory: string; interest: string }
  favorites: Fav[]
  collections: { id: number; name: string }[]
  items: { collectionId: number; favoriteId: number }[]
  routes: number
  applications: number
}

/** Mon compte : profil (ville, intérêts), parcours, favoris et listes — repris de l’espace du prototype, rattachés au compte. */
export function MySpace({ initial }: { initial: SpaceView }) {
  const tx = useTx()
  const [profile, setProfile] = useState(initial.profile)
  const [favorites, setFavorites] = useState(initial.favorites)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const next = { territory: String(fd.get('territory') ?? ''), interest: String(fd.get('interest') ?? '') }
    setBusy(true)
    const r = await fetch('/api/profil', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'profile', profile: next }) })
    setBusy(false)
    if (!r.ok) return setMsg(tx('Enregistrement impossible, réessayez.'))
    setProfile(next)
    setMsg('')
    toast(tx('Profil enregistré'))
  }

  async function remove(f: Fav) {
    const r = await fetch('/api/favorites', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ itemType: f.itemType, itemKey: f.itemKey }) })
    if (!r.ok) return toast(tx('Suppression impossible, réessayez'))
    setFavorites(favorites.filter((x) => x.id !== f.id))
    toast(tx('Retiré de vos favoris'))
  }

  return (
    <>
      <section className="account-block" id="profil">
        <h2>{tx('Mon profil')}</h2>
        <form className="space-profile" onSubmit={saveProfile}>
          <label>
            {tx('Ville ou wilaya · facultatif')}
            <input name="territory" maxLength={80} defaultValue={profile.territory} />
          </label>
          <label>
            {tx('Ce qui m’intéresse · facultatif')}
            <input name="interest" maxLength={160} defaultValue={profile.interest} placeholder={tx('Sorties, écoles, installation…')} />
          </label>
          <button className="button outline" disabled={busy}>
            {busy ? tx('Enregistrement…') : tx('Enregistrer mon profil')}
          </button>
        </form>
        {msg && <p className="auth-msg error">{msg}</p>}
        <div className="next-action space-next">
          <span>{tx('Prochaine étape')}</span>
          <strong>{initial.routes ? tx('Lire les guides recommandés') : tx('Construire mon parcours personnalisé')}</strong>
          <Link className="button text" href={initial.routes ? '/guides' : '/diagnostic'}>
            {tx('Continuer →')}
          </Link>
        </div>
      </section>

      <section className="account-block" id="favoris">
        <h2>{tx('Mes favoris')}</h2>
        {favorites.length ? (
          <ul className="space-favorites">
            {favorites.map((f) => (
              <li key={f.id}>
                <Link href={f.path}>
                  <strong>{f.label || f.itemKey}</strong>
                  <small>{f.itemType === 'guide' ? tx('Guide') : tx('Adresse')}</small>
                </Link>
                <button className="button outline" type="button" onClick={() => void remove(f)}>
                  {tx('Retirer')}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted-line">
            {tx('Enregistrez un guide ou une adresse avec le bouton « Enregistrer » : vous les retrouverez ici.')}{' '}<Link href="/annuaire">{tx('Explorer l’annuaire')}</Link>
          </p>
        )}
        {initial.collections.length > 0 && (
          <div className="space-lists" id="listes">
            <h3>{tx('Mes listes')}</h3>
            {initial.collections.map((c) => (
              <p key={c.id}>
                <b>{c.name}</b> <small>{initial.items.filter((i) => i.collectionId === c.id).length}{' '}{tx('élément(s)')}</small>
              </p>
            ))}
          </div>
        )}
        {initial.applications > 0 && (
          <p className="muted-line">
            <Link href="/professionnels/espace">{tx('Suivre ma candidature')}</Link>
          </p>
        )}
      </section>
    </>
  )
}
