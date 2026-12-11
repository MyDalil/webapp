'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from '@/platform/ui/Link'
import { useLangRouter } from '@/platform/ui/lang'
import { clearMemberHint } from '@/platform/ui/memberHint'
import { langPath } from '@/platform/i18n'
import { setWilaya, wilayaByCode } from '@/platform/shell/wilaya'
import { I } from '@/platform/shell/dashboard/icons'
import { Svg } from '@/platform/shell/dashboard/Svg'
import { dbSaved, saveLook, type Look } from '@/platform/shell/dashboard/Shell'
import { shrinkImage } from '@/platform/ui/shrink'
import type { NotifKey, Proche } from '../../espace'
import type { Base } from './types'

type Screen = 'hub' | 'profil' | 'proches' | 'prefs' | 'notifs' | 'secu' | 'data' | 'del'
const TITLES: Record<Screen, string> = { hub: 'Paramètres', profil: 'Mon profil', proches: 'Mes proches', prefs: 'Préférences', notifs: 'Notifications', secu: 'Connexion et sécurité', data: 'Confidentialité et données', del: 'Supprimer mon compte' }
const LANG = { fr: 'Français', ar: 'العربية', en: 'English' } as const
const LOOK = { L: 'Clair', D: 'Sombre', A: 'Automatique' } as const
/** 5 interrupteurs (11 déc. 2026, décision de Rad) : « Rappels Santé » retiré de l’écran, la valeur `sante` reste gardée en base (sprint dédié plus tard). */
const NOTIFS: [NotifKey, string, string][] = [
  ['rdv', 'Rappels de rendez-vous', 'Par email, la veille'],
  ['wait', 'Liste d’attente', 'Par email'],
  ['dem', 'Réponses à mes demandes', 'Par email'],
  ['msg', 'Messages reçus', 'Par email'],
  ['news', 'Newsletter DALIL', 'Les nouveautés et les guides du mois.'],
]
const TAGS = ['var(--sante)', 'var(--pratique)', 'var(--decouvrir)']
const json = (url: string, method: string, body: unknown) => fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null)

function Switch({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button className="db-switch" type="button" role="switch" aria-checked={on} aria-label={label} onClick={onClick}>
      <span />
    </button>
  )
}

/** Paramètres du compte particulier (maquette Parametres) : accueil et un écran par sujet. */
export function Settings({ base, proches: initialProches, newsletter }: { base: Base; proches: Proche[]; newsletter: boolean }) {
  const router = useLangRouter()
  const params = useSearchParams()
  const asked = params.get('ecran') as Screen | null
  const [screen, setScreenState] = useState<Screen>(asked && asked in TITLES ? asked : 'hub')
  const [prefs, setPrefs] = useState(base.espace.prefs)
  const [notifs, setNotifs] = useState({ ...base.espace.notifs, news: newsletter })
  const [proches, setProches] = useState(initialProches)
  const [adding, setAdding] = useState(false)
  const [sex, setSex] = useState<'Femme' | 'Homme'>('Femme')
  const [wilaya, setW] = useState(base.wilaya)
  const [interest, setInterest] = useState(base.interest)
  const [editInterest, setEditInterest] = useState(false)
  const [photo, setPhoto] = useState(base.photo)
  const [histText, setHistText] = useState('Recherches et fiches vues')
  const [error, setError] = useState('')
  const go = (s: Screen) => {
    setScreenState(s)
    setError('')
    window.scrollTo({ top: 0 })
  }
  const ok = () => dbSaved()
  const patch = async (body: Record<string, unknown>) => {
    const r = await json('/api/compte/espace', 'PATCH', body)
    if (r?.ok) ok()
    else setError((await r?.json().catch(() => ({})))?.error ?? 'Enregistrement impossible.')
    return r?.ok
  }
  const setPref = (p: Partial<typeof prefs>) => {
    setPrefs({ ...prefs, ...p })
    void patch({ prefs: p })
  }
  const flip = (k: NotifKey) => {
    const v = !notifs[k]
    setNotifs({ ...notifs, [k]: v })
    void patch({ notifs: { [k]: v } })
  }
  const logout = async () => {
    await fetch('/api/members/logout', { method: 'POST', credentials: 'include' }).catch(() => null)
    clearMemberHint()
    router.push('/')
    router.refresh()
  }
  const remove = async () => {
    await fetch('/api/compte', { method: 'DELETE' }).catch(() => null)
    clearMemberHint()
    router.push('/')
    router.refresh()
  }
  const name = base.firstName
  const back = screen === 'hub'
  const nOn = NOTIFS.filter(([k]) => notifs[k]).length
  const rows: [Screen, string, string, string, string, string][] = [
    ['profil', 'Mon profil', 'Prénom, nom, email, téléphone, photo', '#0F9D58', 'rgba(15,157,88,.14)', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0'],
    ['proches', 'Mes proches', proches.length ? `${proches.length} proche${proches.length > 1 ? 's' : ''} : ${proches.map((x) => x.firstName).join(', ')}` : 'Aucun proche', '#CA8A04', 'rgba(202,138,4,.14)', 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.2a6.5 6.5 0 0 1 3.5 5.8'],
    ['prefs', 'Préférences', [wilaya.name, LANG[prefs.lang], `mode ${LOOK[prefs.look].toLowerCase()}`].filter(Boolean).join(', '), '#EA580C', 'rgba(234,88,12,.14)', 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4'],
    ['notifs', 'Notifications', `${nOn} sur ${NOTIFS.length} activées, par email`, '#2F6BFF', 'rgba(47,107,255,.14)', 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0'],
    ['secu', 'Connexion et sécurité', 'Code par email', '#7C3AED', 'rgba(124,58,237,.14)', 'M4 11h16v10H4zM8 11V7a4 4 0 0 1 8 0v4'],
    ['data', 'Confidentialité et données', 'Historique, export, nom affiché, cookies', '#DB2777', 'rgba(219,39,119,.14)', 'M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z'],
  ]

  const saveProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    await patch({ profile: { firstName: fd.get('firstName'), lastName: fd.get('lastName'), phone: fd.get('phone') } })
    router.refresh()
  }
  const changePhoto = async (file: File | undefined) => {
    if (!file) return
    setError('')
    const blob = await shrinkImage(file, 800).catch(() => file)
    const fd = new FormData()
    fd.append('file', blob, 'photo.jpg')
    const r = await fetch('/api/compte/photo', { method: 'POST', body: fd }).catch(() => null)
    const d = r ? await r.json().catch(() => ({})) : {}
    if (!r?.ok) return setError(d.error ?? 'Envoi impossible.')
    setPhoto(d.url ?? photo)
    ok()
  }
  const addProche = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const r = await json('/api/compte/proches', 'POST', { ...Object.fromEntries(fd), sex })
    const d = r ? await r.json().catch(() => ({})) : {}
    if (!r?.ok) return setError(d.error ?? 'Enregistrement impossible.')
    setProches(d.proches)
    setAdding(false)
    ok()
  }
  const removeProche = async (id: string) => {
    const r = await json('/api/compte/proches', 'DELETE', { id })
    const d = r ? await r.json().catch(() => ({})) : {}
    if (r?.ok) {
      setProches(d.proches)
      ok()
    }
  }
  const pickWilaya = (code: number) => {
    const w = wilayaByCode(code)
    setW({ code, name: w?.name ?? '' })
    setWilaya(w)
    ok()
  }
  const saveInterest = async () => {
    await json('/api/test-session', 'POST', { action: 'profile', profile: { territory: '', interest } })
    setEditInterest(false)
    ok()
  }
  const pickLang = (l: 'fr' | 'ar' | 'en') => {
    setPref({ lang: l })
    window.location.assign(langPath(l, '/mon-compte/parametres?ecran=prefs'))
  }

  return (
    <div className="db-set">
      <div className="db-sethead">
        {back ? (
          <Link className="db-round rb" href="/mon-compte" aria-label="Retour à mon espace">
            <Svg d={I.back} size={18} width={2} />
          </Link>
        ) : (
          <button className="db-round rb" type="button" onClick={() => go('hub')} aria-label="Retour aux paramètres">
            <Svg d={I.back} size={18} width={2} />
          </button>
        )}
        <div>
          {!back && <small>Paramètres</small>}
          <h1>{TITLES[screen]}</h1>
        </div>
      </div>
      {error && <p className="auth-msg error" role="alert">{error}</p>}

      {screen === 'hub' && (
        <>
          <button className="db-who hr" type="button" onClick={() => go('profil')}>
            <span>{photo ? <img src={photo} alt="" /> : base.initial}</span>
            <span>
              <b>{name}</b>
              <small>{base.verified ? 'Compte particulier, email confirmé' : 'Compte particulier'}</small>
            </span>
            <Svg d={I.chev} size={18} width={2} />
          </button>
          <div className="db-group">
            {rows.map(([k, label, sum, color, tint, icon]) => (
              <button key={k} className="db-srow hr" type="button" onClick={() => go(k)}>
                <i style={{ background: tint }}>
                  <Svg d={icon} size={19} stroke={color} />
                </i>
                <span>
                  <b>{label}</b>
                  <small>{sum}</small>
                </span>
                <Svg d={I.chev} size={18} width={2} />
              </button>
            ))}
          </div>
          <div className="db-group">
            <button className="db-srow hr" type="button" onClick={logout}>
              <i style={{ background: 'var(--row)' }}>
                <Svg d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4" size={18} />
              </i>
              <span>
                <b>Se déconnecter</b>
              </span>
            </button>
            <button className="db-srow hr danger" type="button" onClick={() => go('del')}>
              <i style={{ background: 'var(--dangerbg)' }}>
                <Svg d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" size={18} />
              </i>
              <span>
                <b>Supprimer mon compte</b>
              </span>
              <Svg d={I.chev} size={18} width={2} />
            </button>
          </div>
          <nav className="db-legal" aria-label="Aide et informations légales">
            <Link href="/feedback">Nous écrire</Link>
            <Link href="/conditions-utilisation">Conditions d&apos;utilisation</Link>
            <Link href="/confidentialite">Confidentialité</Link>
            <Link href="/cookies">Cookies</Link>
          </nav>
        </>
      )}

      {screen === 'profil' && (
        <form className="db-sec gap18" onSubmit={saveProfile}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <span className="db-ava64" style={{ width: 64, height: 64, fontSize: 24 }}>{photo ? <img src={photo} alt="" /> : base.initial}</span>
            <span style={{ flex: 1, fontFamily: 'Manrope, sans-serif', fontSize: 19, fontWeight: 700 }}>{name}</span>
            <label className="db-btn ghost rb" style={{ height: 40, fontSize: 14, padding: '0 16px' }}>
              Changer la photo
              <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => changePhoto(e.target.files?.[0])} />
            </label>
          </div>
          <div className="db-formgrid">
            <label className="db-lbl">
              Prénom
              <input className="db-fld" name="firstName" defaultValue={base.firstName} required maxLength={80} />
            </label>
            <label className="db-lbl">
              Nom
              <input className="db-fld" name="lastName" defaultValue={base.lastName} placeholder="Votre nom" maxLength={80} />
            </label>
            <label className="db-lbl">
              <span style={{ display: 'flex', justifyContent: 'space-between' }}>
                Email{base.verified && <span style={{ color: 'var(--green)', fontWeight: 600 }}>Confirmé</span>}
              </span>
              <input className="db-fld" type="email" value={base.email} readOnly placeholder="votre@email.com" />
            </label>
            <label className="db-lbl">
              Téléphone
              <input className="db-fld" type="tel" name="phone" defaultValue={base.phone} placeholder="Votre numéro" maxLength={30} />
            </label>
          </div>
          <button className="db-save" type="submit">
            Enregistrer
          </button>
        </form>
      )}

      {screen === 'proches' && (
        <section className="db-sec">
          {proches.map((p) => (
            <div key={p.id} className="db-proche">
              <span>{p.firstName.charAt(0).toUpperCase()}</span>
              <span className="one">{[p.firstName, p.lastName].filter(Boolean).join(' ')}</span>
              <button className="db-btn ghost rb" type="button" aria-label={`Retirer ${p.firstName}`} onClick={() => removeProche(p.id)}>
                Retirer
              </button>
            </div>
          ))}
          {proches.length === 0 && <p className="db-empty" style={{ padding: 14, fontSize: 13 }}>Aucun proche</p>}
          {adding ? (
            <form onSubmit={addProche} style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 14, borderRadius: 14, border: '1px solid var(--line)' }}>
              <div className="db-formgrid sm">
                <label className="db-lbl">
                  Prénom
                  <input className="db-fld" name="firstName" required maxLength={60} />
                </label>
                <label className="db-lbl">
                  Nom
                  <input className="db-fld" name="lastName" maxLength={60} />
                </label>
                <label className="db-lbl">
                  Date de naissance
                  <input className="db-fld" type="date" name="birthDate" />
                </label>
                <label className="db-lbl">
                  Téléphone
                  <input className="db-fld" type="tel" name="phone" maxLength={30} />
                </label>
                <label className="db-lbl">
                  Email
                  <input className="db-fld" type="email" name="email" maxLength={120} />
                </label>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <span style={{ flex: 1, fontWeight: 600, fontSize: 14 }}>Sexe</span>
                <span className="db-seg" role="radiogroup" aria-label="Sexe">
                  {(['Femme', 'Homme'] as const).map((s) => (
                    <button key={s} type="button" role="radio" aria-checked={sex === s} onClick={() => setSex(s)}>
                      {s}
                    </button>
                  ))}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button className="db-save ghost rb" type="button" onClick={() => setAdding(false)}>
                  Annuler
                </button>
                <button className="db-save" type="submit">
                  Enregistrer
                </button>
              </div>
            </form>
          ) : (
            <button className="db-save ghost rb" type="button" style={{ alignSelf: 'flex-start' }} onClick={() => setAdding(true)}>
              Ajouter un proche
            </button>
          )}
        </section>
      )}

      {screen === 'prefs' && (
        <section className="db-sec">
          <div className="db-srow2">
            <span>
              <b>Ville</b>
              <small>Ce qui est proche de vous passe en premier.</small>
            </span>
            <span className="db-select rb">
              {wilaya.name || '—'}
              <Svg d={I.down} size={14} width={2} />
              <select aria-label="Ville" value={wilaya.code ?? ''} onChange={(e) => pickWilaya(Number(e.target.value))}>
                {!wilaya.code && <option value="">—</option>}
                {base.wilayas.map((w) => (
                  <option key={w.code} value={w.code}>
                    {w.name}
                  </option>
                ))}
              </select>
            </span>
          </div>
          <div className="db-srow2">
            <span>
              <b>Géolocalisation</b>
              <small>Pour trouver les adresses autour de vous.</small>
            </span>
            <Switch
              on={prefs.geo}
              label="Géolocalisation"
              onClick={() => {
                if (!prefs.geo && navigator.geolocation) navigator.geolocation.getCurrentPosition(() => setPref({ geo: true }), () => setPref({ geo: false }))
                else setPref({ geo: false })
              }}
            />
          </div>
          <div className="db-srow2">
            <span style={{ gap: 6 }}>
              <b>Centres d&apos;intérêt</b>
              {editInterest ? (
                <input className="db-fld" style={{ height: 40 }} aria-label="Centres d'intérêt" value={interest} maxLength={160} onChange={(e) => setInterest(e.target.value)} onBlur={saveInterest} autoFocus />
              ) : (
                <span className="db-tags">
                  {interest
                    .split(/[,;·]/)
                    .map((x) => x.trim())
                    .filter(Boolean)
                    .map((x, i) => (
                      <span key={x} style={{ background: TAGS[i % 3] }}>
                        {x}
                      </span>
                    ))}
                </span>
              )}
            </span>
            {!editInterest && (
              <button className="db-link" type="button" style={{ fontSize: 14 }} onClick={() => setEditInterest(true)}>
                Modifier
              </button>
            )}
          </div>
          <div className="db-srow2">
            <span>
              <b>Langue</b>
            </span>
            <span className="db-seg" role="radiogroup" aria-label="Langue">
              {(Object.keys(LANG) as (keyof typeof LANG)[]).map((l) => (
                <button key={l} type="button" role="radio" aria-checked={prefs.lang === l} onClick={() => pickLang(l)}>
                  {LANG[l]}
                </button>
              ))}
            </span>
          </div>
          <div className="db-srow2">
            <span>
              <b>Apparence</b>
            </span>
            <span className="db-seg" role="radiogroup" aria-label="Apparence">
              {(Object.keys(LOOK) as Look[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  aria-checked={prefs.look === l}
                  onClick={() => {
                    setPrefs({ ...prefs, look: l })
                    void saveLook(l).then(ok)
                  }}
                >
                  {LOOK[l]}
                </button>
              ))}
            </span>
          </div>
        </section>
      )}

      {screen === 'notifs' && (
        <>
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14 }}>Par email. Chaque choix s&apos;enregistre tout de suite.</p>
          <section className="db-sec">
            {NOTIFS.map(([k, label, hint]) => (
              <div key={k} className="db-srow2" style={{ flexWrap: 'nowrap' }}>
                <span>
                  <b>{label}</b>
                  <small>{hint}</small>
                </span>
                <Switch on={notifs[k]} label={label} onClick={() => flip(k)} />
              </div>
            ))}
          </section>
        </>
      )}

      {screen === 'secu' && (
        <section className="db-sec">
          <div className="db-srow2" style={{ flexWrap: 'nowrap' }}>
            <span style={{ width: 36, height: 36, flex: 'none', borderRadius: '50%', background: 'rgba(56,209,129,.16)', display: 'grid', placeItems: 'center' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" style={{ width: 16, height: 16, fill: 'none', stroke: '#0F9D58', strokeWidth: 2 }} aria-hidden="true">
                <rect x="4" y="10" width="16" height="11" rx="3" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              </svg>
            </span>
            <span>
              <b>Connexion par code email</b>
              <small>Un code arrive par email à chaque connexion. Aucun mot de passe à retenir.</small>
            </span>
          </div>
          <div className="db-srow2">
            <span>
              <b>Cet appareil</b>
            </span>
            <button className="db-btn ghost rb" type="button" onClick={logout}>
              Se déconnecter
            </button>
          </div>
        </section>
      )}

      {screen === 'data' && (
        <section className="db-sec">
          <label className="db-srow2">
            <span style={{ flex: '1 1 200px' }}>
              <b>Nom affiché sur mes annonces</b>
              <small>Les autres membres voient ce nom.</small>
            </span>
            <input className="db-fld" style={{ flex: '1 1 160px', height: 40, background: 'var(--chip)' }} defaultValue={base.espace.displayName || base.firstName} maxLength={60} onBlur={(e) => patch({ displayName: e.target.value })} />
          </label>
          <div className="db-srow2">
            <span style={{ flex: '1 1 200px' }}>
              <b>Mon historique</b>
              <small>{histText}</small>
            </span>
            <Switch on={prefs.history} label="Mon historique" onClick={() => setPref({ history: !prefs.history })} />
            <button
              className="db-btn ghost rb"
              type="button"
              onClick={async () => {
                await json('/api/compte/historique', 'DELETE', {})
                setHistText('Historique effacé.')
                ok()
              }}
            >
              Tout effacer
            </button>
          </div>
          <div className="db-srow2">
            <span style={{ flex: '1 1 200px' }}>
              <b>Mes données</b>
              <small>Une copie de votre compte, de vos rendez-vous, demandes et annonces.</small>
            </span>
            <a className="db-btn ghost rb" href="/api/compte/export" download>
              Télécharger
            </a>
          </div>
          <div className="db-srow2">
            <span>
              <b>Cookies</b>
            </span>
            <Link href="/cookies" style={{ fontSize: 14, fontWeight: 600 }}>
              Gérer mes choix
            </Link>
          </div>
        </section>
      )}

      {screen === 'del' && (
        <section className="db-sec danger">
          <span style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--dangerbg)', color: 'var(--danger)', display: 'grid', placeItems: 'center' }}>
            <Svg d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" size={20} />
          </span>
          <p style={{ margin: 0, fontSize: 15 }}>Vos rendez-vous à venir seront annulés et vos données effacées. C&apos;est définitif.</p>
          <p style={{ margin: 0, fontSize: 14, color: 'var(--muted)' }}>Avant, vous pouvez télécharger une copie de vos données.</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="db-btn danger" type="button" style={{ height: 44, fontSize: 14, padding: '0 20px' }} onClick={remove}>
              Supprimer définitivement
            </button>
            <button className="db-btn ghost rb" type="button" style={{ height: 44, fontSize: 14, padding: '0 20px' }} onClick={() => go('hub')}>
              Annuler
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
