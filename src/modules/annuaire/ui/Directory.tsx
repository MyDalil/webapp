'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLang } from '@/platform/ui/lang'
import { useTx } from '@/platform/ui/text'
import { categoryLabel, langPath } from '@/platform/i18n'
import dynamic from 'next/dynamic'
import Link from '@/platform/ui/Link'
import { Icon } from '@/platform/ui/Icon'
import { PlaceRow } from './PlaceRow'
import type { ListCard } from '../queries'
import { LANGUAGES } from '@/platform/referentiel/languages'
import { WILAYAS } from '@/platform/referentiel/catalog'
import { useWilaya } from '@/platform/shell/wilaya'
import { filterPlaces, parWilaya, verifiedCriteria } from '../filters'
import { MicButton } from '@/platform/ui/MicButton'
import { MoreFilters } from '@/platform/ui/MoreFilters'
import { directCategory } from '@/platform/referentiel/slugify'
import { categoryPath } from '@/platform/referentiel/slug'
import { distanceLabel, kmBetween, positionOf, positionParam } from '@/platform/position'
import { toast } from '@/platform/shell/toast'

const DirectoryMap = dynamic(() => import('./DirectoryMap').then((m) => m.DirectoryMap), { ssr: false })

/** Valeurs DALIL en tête (espace de prière, sans alcool, non-mixité), puis l’ordre alphabétique. */
const FIRST_CRITERIA = ['Espace de prière', 'Sans alcool', 'Espace femmes', 'Horaires hommes / femmes', 'Piscine non mixte']
const kmFrom = (me: [number, number], pos: [number, number] | null) => (pos ? kmBetween({ lat: me[0], lng: me[1] }, { lat: pos[0], lng: pos[1] }) : 1e6)
/** Lignes montrées d’abord, puis à chaque « Voir plus » : la page reste légère sur un téléphone ; la carte montre tout. */
const STEP = 60
/** Liste nationale : quelques adresses par ville, puis « Tout voir » — comme « Trouver un praticien ». */
const PAR_VILLE = 4
const VILLES = 12

/**
 * Annuaire (24 déc. 2026) : même modèle que « Trouver un praticien » — recherche en haut, catégories en pastilles, lignes, carte à côté.
 * La catégorie se choisit par les pastilles seulement : chacune a sa page. Données : collection « Adresses » (Neon).
 */
export function Directory({
  places: initial, total: initialTotal, initialSector = '', initialCategory = '', initialWilaya = '', photo, intro, nav, sponsored, foot, counts,
}: {
  places: ListCard[]; total?: number; initialSector?: string; initialCategory?: string; initialWilaya?: string
  /** Photo d’en-tête, titre de la page, choix de la catégorie, mises en avant et liens par ville : rendus par le serveur, placés ici. */
  photo: ReactNode; intro: ReactNode; nav?: ReactNode; sponsored?: ReactNode; foot?: ReactNode
  /** Nombre exact d’adresses de la catégorie par wilaya (la page ne reçoit que les premières). */
  counts?: Record<string, number>
}) {
  // Fiches reçues du serveur pour le périmètre courant (secteur, spécialité, wilaya, texte) ; les autres filtres s’appliquent ici.
  const lang = useLang()
  const tx = useTx()
  const t = (fr: string, en: string, ar: string) => ({ fr, en, ar })[lang]
  const [failed, setFailed] = useState(false)
  const [places, setPlaces] = useState(initial)
  const [total, setTotal] = useState(initialTotal ?? initial.length)
  const [loading, setLoading] = useState(false)
  const [q, setQ] = useState('')
  const sector = initialSector
  const category = initialCategory
  const [city, setCity] = useState('')
  const [status, setStatus] = useState('')
  const [language, setLanguage] = useState('')
  const [order, setOrder] = useState<'relevance' | 'recent'>('relevance')
  const [wilaya, setWilayaFilter] = useState(initialWilaya)
  const [theme, setTheme] = useState<'nature' | ''>('')
  const [favorite, setFavorite] = useState(false)
  const [criteria, setCriteria] = useState<string[]>([])
  const [shown, setShown] = useState(STEP)
  const [villes, setVilles] = useState(VILLES)
  const chosen = useWilaya()
  // Carte de la fiche praticien : en bandeau au-dessus de la liste, au niveau des rues ; plein écran à la demande sur téléphone et tablette.
  const [mapOpen, setMapOpen] = useState(false)
  // La carte se charge quand la page est au repos : le titre et la liste d’abord.
  const [mapReady, setMapReady] = useState(false)
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 600))
    idle(() => setMapReady(true), { timeout: 2500 })
  }, [])
  const [picked, setPicked] = useState<string | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)
  const [whole, setWhole] = useState(false)
  // « Autour de moi » : position arrondie à 100 m, gardée dans la page seulement.
  const [me, setMe] = useState<[number, number] | null>(null)
  const [locating, setLocating] = useState(false)
  useEffect(() => {
    document.documentElement.classList.toggle('map-sheet-open', mapOpen)
    return () => document.documentElement.classList.remove('map-sheet-open')
  }, [mapOpen])
  // Wilaya imposée par le lien ou choisie ici : la wilaya de l’en-tête ne l’écrase plus (ref lue dans le même rendu).
  const pinned = useRef(Boolean(initialWilaya))
  const choisirWilaya = (name: string) => {
    pinned.current = true
    setMe(null)
    setWilayaFilter(name)
    setCity('')
  }
  const around = () => {
    if (me) return setMe(null)
    const no = t('Position non disponible. Autorisez la localisation, ou choisissez une wilaya.', 'Location unavailable. Allow location access, or choose a province.', 'تعذّر تحديد الموقع. اسمح بالوصول إلى الموقع، أو اختر ولاية.')
    if (!('geolocation' in navigator)) return toast(no)
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false)
        const at = positionOf(positionParam(p.coords.latitude, p.coords.longitude))
        if (!at) return toast(t('Vous êtes hors d’Algérie. Choisissez une wilaya.', 'You are outside Algeria. Choose a province.', 'أنت خارج الجزائر. اختر ولاية.'))
        // La position l’emporte sur la wilaya et la ville choisies.
        pinned.current = true
        setWilayaFilter('')
        setCity('')
        setWhole(false)
        setMe([at.lat, at.lng])
      },
      () => {
        setLocating(false)
        toast(no)
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    )
  }

  // Liens des menus et des cartes : ?category=…, ?theme=nature, ?wilaya=<code ou nom>, ?q=…, ?ville=…
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    // Ancienne adresse (?category=…) : la page de la catégorie, une seule présentation.
    const direct = directCategory(`${window.location.pathname.replace(/^\/(en|ar)(?=\/)/, '')}${window.location.search}`)
    if (direct) return window.location.replace(langPath(lang, direct))
    if (params.get('theme') === 'nature') setTheme('nature')
    if (params.get('coeur') === '1') setFavorite(true)
    const w = params.get('wilaya')
    const named = w ? (WILAYAS.find((x) => String(x.code) === w || x.name === w)?.name ?? '') : ''
    if (named) {
      pinned.current = true
      setWilayaFilter(named)
    }
    const text = params.get('q') ?? params.get('ville')
    if (text) setQ(text)
  }, [])
  // Wilaya de l’en-tête : appliquée par défaut, modifiable ici (sauf si le lien en impose une).
  useEffect(() => {
    if (!pinned.current) setWilayaFilter(chosen?.name ?? '')
  }, [chosen])

  // Périmètre serveur : relu à chaque changement de secteur, spécialité, wilaya, coups de cœur ou recherche (après 350 ms de pause).
  const scope = JSON.stringify({ sector, category, wilaya, q: q.trim(), favorite, me })
  const firstScope = useRef(scope)
  useEffect(() => {
    if (scope === firstScope.current) return
    firstScope.current = ''
    const ctrl = new AbortController()
    const timer = window.setTimeout(async () => {
      setLoading(true)
      setFailed(false)
      const p = new URLSearchParams()
      if (sector) p.set('sector', sector)
      if (category) p.set('category', category)
      if (wilaya) p.set('wilaya', wilaya)
      if (q.trim()) p.set('q', q.trim())
      if (favorite) p.set('coeur', '1')
      if (me) p.set('pos', positionParam(me[0], me[1]))
      try {
        const res = await fetch(`/api/annuaire?${p}`, { signal: ctrl.signal })
        if (!res.ok) setFailed(true)
        else {
          const data = (await res.json()) as { places: ListCard[]; total: number }
          if (ctrl.signal.aborted) return
          setPlaces(data.places)
          setTotal(data.total)
        }
      } catch {
        if (!ctrl.signal.aborted) setFailed(true)
      } finally {
        if (!ctrl.signal.aborted) setLoading(false)
      }
    }, 350)
    return () => {
      ctrl.abort()
      window.clearTimeout(timer)
    }
  }, [scope]) // eslint-disable-line react-hooks/exhaustive-deps

  const [showFilters, setShowFilters] = useState(false)
  const scoped = useMemo(() => filterPlaces(places, { sector, wilaya }), [places, sector, wilaya])
  const wilayas = useMemo(() => WILAYAS.map((w) => w.name).sort((a, b) => a.localeCompare(b, 'fr')), [])
  const cities = useMemo(() => [...new Set(scoped.map((p) => p.city))].sort((a, b) => a.localeCompare(b, 'fr')), [scoped])

  const results = useMemo(() => {
    const list = filterPlaces(scoped, { q, category, theme, city, status, language, favorite, criteria })
    // Autour de soi : la plus proche d’abord ; une position approximative passe après les positions sûres.
    if (me) return [...list].sort((a, b) => Number(b.exact) - Number(a.exact) || kmFrom(me, a.pos) - kmFrom(me, b.pos))
    return order === 'recent' ? [...list].sort((a, b) => b.updated.localeCompare(a.updated)) : list
  }, [scoped, q, category, theme, city, status, order, language, favorite, criteria, me])

  // Un autre filtre : on repart du début de la liste.
  const [listed, setListed] = useState(results)
  if (listed !== results) {
    setListed(results)
    setShown(STEP)
    setVilles(VILLES)
    setPicked(null)
  }

  const checkable = useMemo(() => verifiedCriteria(scoped).sort((a, b) => (FIRST_CRITERIA.includes(b) ? 1 : 0) - (FIRST_CRITERIA.includes(a) ? 1 : 0)), [scoped])

  const open = picked ? results.find((p) => p.slug === picked) : null
  const vague = results.some((p) => p.pos && !p.exact)
  const away = (p: ListCard) => {
    if (!me || !p.pos || !p.exact) return null
    const d = distanceLabel(kmFrom(me, p.pos))
    return t(`à ${d} de vous`, `${d} from you`, `على بعد ${d} منك`)
  }
  const mapList = useMemo(() => ({ me, all: whole, open: mapOpen, active: hovered ?? picked, picked, onPick: setPicked }), [me, whole, mapOpen, hovered, picked])

  const extra = [city, language, status, order === 'recent' ? 'recent' : ''].filter(Boolean).length + criteria.length
  // Un filtre qui ne changerait rien n’est pas proposé.
  const parlees = useMemo(() => new Set(scoped.flatMap((p) => p.languages)), [scoped])
  const verifiees = scoped.some((p) => p.status === 'verified' || p.status === 'labelled')
  // Filtres posés, écrits au-dessus des résultats : on voit ce qui réduit la liste, on l’enlève d’un geste.
  const poses: { key: string; label: string }[] = [
    ...(q.trim() ? [{ key: 'q', label: `« ${q.trim()} »` }] : []),
    ...(wilaya && wilaya !== initialWilaya ? [{ key: 'wilaya', label: wilaya }] : []),
    ...(city ? [{ key: 'city', label: city }] : []),
    ...(language ? [{ key: 'language', label: tx(LANGUAGES.find((l) => l.value === language)?.label ?? language) }] : []),
    ...(status ? [{ key: 'status', label: t('Vérifiée par DALIL', 'Verified by DALIL', 'تحقّق منه دليل') }] : []),
    ...(favorite ? [{ key: 'favorite', label: t('Coups de cœur', 'Our favourites', 'مختاراتنا') }] : []),
    ...(theme === 'nature' ? [{ key: 'theme', label: t('Nature & Espaces', 'Nature', 'الطبيعة') }] : []),
    ...criteria.map((c) => ({ key: `critere:${c}`, label: tx(c) })),
  ]
  /** Retire un filtre posé, ou tous (`null`). */
  const retirer = (key: string | null) => {
    const vise = (k: string) => key === null || key === k
    if (vise('q')) setQ('')
    if (vise('wilaya')) choisirWilaya(initialWilaya)
    if (vise('city')) setCity('')
    if (vise('language')) setLanguage('')
    if (vise('status')) setStatus('')
    if (vise('favorite')) setFavorite(false)
    if (vise('theme')) setTheme('')
    setCriteria((l) => (key === null ? [] : l.filter((c) => key !== `critere:${c}`)))
  }
  const groupes = useMemo(() => (!wilaya && !me && !city && order === 'relevance' && sector && sector !== 'culture-nature-loisirs' ? parWilaya(results) : []), [results, wilaya, me, city, order, sector])
  const ranges = groupes.length > 1
  // Nombre annoncé : celui de la base tant que rien n’est filtré dans la page, sinon celui de la liste.
  const local = Boolean(city || language || status || theme || criteria.length)
  const n = me || local ? results.length : Math.max(total, results.length)
  const combien = (x: number) => ({ fr: `${x.toLocaleString('fr-FR')} ${x > 1 ? 'adresses' : 'adresse'}`, en: `${x.toLocaleString('en')} ${x > 1 ? 'places' : 'place'}`, ar: `${x.toLocaleString('fr-FR')} عنوانًا` })[lang]
  const ligne = (p: ListCard) => (
    <li key={p.slug} onMouseEnter={() => setHovered(p.slug)} onMouseLeave={() => setHovered(null)}>
      <PlaceRow p={p} distance={away(p)} />
    </li>
  )
  return (
    <div className="praticiens dir">
      <section className="praticiens-hero">
        {photo}
        <div className="container">
          {intro}
          <div className="praticiens-search dir-search" role="search">
            <label className="dir-q">
              <span>{t('Recherche', 'Search', 'بحث')}</span>
              <span className="field-icon">
                <Icon name="search" />
                <input name="q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Nom, lieu, métier…', 'Name, place, profession…', 'اسم، مكان، مهنة…')} />
                <MicButton />
              </span>
            </label>
            <label>
          <span>{t('Wilaya', 'Province', 'الولاية')}</span>
          <select
            value={wilaya}
            onChange={(e) => choisirWilaya(e.target.value)}
          >
            <option value="">{t('Toutes les wilayas', 'All provinces', 'كل الولايات')}</option>
            {(wilaya && !wilayas.includes(wilaya) ? [wilaya, ...wilayas] : wilayas).map((w) => (
              <option key={w}>{w}</option>
            ))}
          </select>
        </label>
            <MoreFilters active={extra}>
            {cities.length > 1 && (
            <label>
          <span>{t('Ville', 'City', 'المدينة')}</span>
          <select value={city} onChange={(e) => setCity(e.target.value)}>
            <option value="">{t('Toutes les villes', 'All cities', 'كل المدن')}</option>
            {cities.map((c) => (
              <option key={c} value={c}>{categoryLabel(c, lang)}</option>
            ))}
          </select>
        </label>
            )}
            {(parlees.size > 0 || language) && (
            <label>
          <span>{t('Langue parlée', 'Language spoken', 'اللغة المتداولة')}</span>
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="">{t('Toutes les langues', 'All languages', 'كل اللغات')}</option>
            {LANGUAGES.filter((l) => parlees.has(l.value) || l.value === language).map((l) => (
              <option key={l.value} value={l.value}>
                {tx(l.label)}
              </option>
            ))}
          </select>
        </label>
            )}
            {(verifiees || status) && (
            <label>
          <span>{t('Vérification', 'Verification', 'التحقق')}</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{t('Toutes les adresses', 'All listings', 'كل العناوين')}</option>
            <option value="verified">{t('Vérifiée par DALIL', 'Verified by DALIL', 'تحقّق منه دليل')}</option>
          </select>
        </label>
            )}
            <label>
          <span>{t('Priorité', 'Sort by', 'ترتيب حسب')}</span>
          <select value={order} onChange={(e) => setOrder(e.target.value as 'relevance' | 'recent')}>
            <option value="relevance">{t('Les plus pertinents', 'Most relevant', 'الأكثر صلة')}</option>
            <option value="recent">{t('Mises à jour récentes', 'Recently updated', 'آخر التحديثات')}</option>
          </select>
        </label>
            </MoreFilters>
          </div>
        </div>
      </section>
      <section className="section container">
        {nav}
        {checkable.length > 0 && (
          <fieldset className="criteria-filter activity-chips">
            <legend>{t('Critères vérifiés par DALIL', 'Checked by DALIL', 'معايير تحقّق منها دليل')}</legend>
            {checkable.map((c) => (
              <button key={c} type="button" className="chip-toggle" aria-pressed={criteria.includes(c)} onClick={() => setCriteria(criteria.includes(c) ? criteria.filter((x) => x !== c) : [...criteria, c])}>
                {tx(c)}
              </button>
            ))}
          </fieldset>
        )}
        {sponsored}
        <div className={`dir-body${results.some((p) => p.pos) ? ' has-map' : ''}`}>
        {results.some((p) => p.pos) && (
          <div className={`dir-map${mapOpen ? ' is-open' : ''}`} role="region" aria-label={t('Carte des adresses', 'Map of places', 'خريطة العناوين')}>
            {mapReady && <DirectoryMap places={results} list={mapList} />}
            <div className="dir-map-tools">
              <button type="button" className="dir-map-pill" onClick={around} disabled={locating} aria-pressed={Boolean(me)}>
                <Icon name="locate" /> {locating ? t('Localisation…', 'Locating…', 'جارٍ تحديد الموقع…') : t('Autour de moi', 'Near me', 'بالقرب مني')}
              </button>
              {!me && (
                <button type="button" className="dir-map-pill is-whole" onClick={() => { setPicked(null); setWhole(!whole) }} aria-pressed={whole}>
                  {wilaya || t('Toute l’Algérie', 'All of Algeria', 'كل الجزائر')}
                </button>
              )}
              <button type="button" className="dir-map-pill is-expand" onClick={() => setMapOpen(!mapOpen)}>
                <Icon name={mapOpen ? 'list' : 'expand'} /> {mapOpen ? t('Voir la liste', 'View list', 'عرض القائمة') : t('Agrandir', 'Enlarge', 'تكبير')}
              </button>
            </div>
            {open ? (
              <div className="dir-map-card">
                <PlaceRow p={open} distance={away(open)} />
                <button type="button" className="dir-map-close" onClick={() => setPicked(null)} aria-label={t('Fermer', 'Close', 'إغلاق')}>
                  <Icon name="x" />
                </button>
              </div>
            ) : (
              vague && (
                <p className="dir-map-key">
                  <span className="is-exact">{t('Position exacte', 'Exact location', 'موقع دقيق')}</span>
                  <span className="is-vague">{t('Position approximative', 'Approximate location', 'موقع تقريبي')}</span>
                </p>
              )
            )}
          </div>
        )}
          <div className="dir-list">
            {failed && <p role="alert" className="list-note">{t('Recherche interrompue. Les résultats peuvent être incomplets.', 'Search interrupted. Results may be incomplete.', 'توقف البحث. قد تكون النتائج غير مكتملة.')}</p>}
            <div className="dir-head">
              <h2 className="list-title" aria-live="polite">
                {loading ? t('Recherche…', 'Searching…', 'جارٍ البحث…') : results.length ? combien(n) : t('Aucune adresse', 'No listings', 'لا توجد عناوين')}
                {me && !loading && results.length ? ` ${t('autour de vous', 'around you', 'بالقرب منك')}` : ''}
                {wilaya && !loading ? ` · ${wilaya}` : ''}
              </h2>
              {poses.length > 0 && (
                <ul className="dir-chips" aria-label={t('Filtres posés', 'Active filters', 'التصفية المفعّلة')}>
                  {poses.map((f) => (
                    <li key={f.key}>
                      <button type="button" className="chip chip-remove" onClick={() => retirer(f.key)} aria-label={`${t('Retirer le filtre', 'Remove filter', 'إزالة التصفية')} ${f.label}`}>
                        {f.label} <span aria-hidden="true">×</span>
                      </button>
                    </li>
                  ))}
                  {poses.length > 1 && (
                    <li>
                      <button type="button" className="dir-clear" onClick={() => retirer(null)}>
                        {t('Tout effacer', 'Clear all', 'مسح الكل')}
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </div>
            {ranges ? (
              groupes.slice(0, villes).map((g) => {
                // Nombre écrit seulement s’il est exact : la page ne reçoit que les premières adresses d’une grande liste.
                const tous = g.wilaya && !q.trim() && !local && counts?.[g.wilaya] ? counts[g.wilaya] : null
                const reste = (tous ?? g.places.length) > PAR_VILLE || (!tous && total > results.length)
                const code = WILAYAS.find((w) => w.name === g.wilaya)?.code
                const voir = `${t('Tout voir', 'View all', 'عرض الكل')}${tous ? ` (${tous.toLocaleString('fr-FR')})` : ''} ›`
                return (
                  <div className="list-block" key={g.wilaya ?? '-'}>
                    <h3 className="list-title">
                      {g.wilaya ?? t('Autres villes', 'Other cities', 'مدن أخرى')}
                      {g.wilaya && reste &&
                        (category && code && !poses.length ? (
                          <Link href={categoryPath(sector, category, code)} prefetch={false} aria-label={`${voir} ${g.wilaya}`}>{voir}</Link>
                        ) : (
                          <button type="button" onClick={() => choisirWilaya(g.wilaya!)} aria-label={`${voir} ${g.wilaya}`}>{voir}</button>
                        ))}
                    </h3>
                    <ul className="sr-list">{g.places.slice(0, g.wilaya ? PAR_VILLE : undefined).map(ligne)}</ul>
                  </div>
                )
              })
            ) : results.length ? (
              <ul className="sr-list">{results.slice(0, shown).map(ligne)}</ul>
            ) : (
            <div className="empty-state">
              <h3>{category ? t(`Pas encore de fiche « ${category} » ici.`, `No “${categoryLabel(category, lang)}” listing here yet.`, `لا توجد بعد صفحة «${categoryLabel(category, lang)}» هنا.`) : places.length ? t('Aucun résultat précis.', 'No precise result.', 'لا نتيجة دقيقة.') : t('La sélection se prépare.', 'The selection is being prepared.', 'الاختيار قيد التحضير.')}</h3>
              <p>
                {t('Élargissez vos filtres,', 'Widen your filters,', 'وسّع التصفية،')} <Link href="/recherche">{t('demandez à DALIL', 'ask DALIL', 'اسأل دليل')}</Link> {t('ou', 'or', 'أو')} <Link href="/proposer">{t('proposez une adresse', 'suggest a place', 'اقترح عنوانًا')}</Link>.
              </p>
              {/* Jamais une liste vide (décision de Rad, 2026-10-26) : d’autres adresses réelles de la même rubrique. */}
              {!!places.length && (
                <div className="empty-fallback">
                  <p>
                    <b>{t('Dans la même rubrique :', 'In the same section:', 'في القسم نفسه:')}</b>
                  </p>
                  <ul>
                    {(scoped.length ? scoped : places)
                      .filter((p) => p.category !== category)
                      .slice(0, 6)
                      .map((p) => (
                        <li key={p.slug}>
                          <Link href={`/adresses/${p.slug}`}>{p.name}</Link>
                          <small>
                            {categoryLabel(p.category, lang)} · {p.city}
                          </small>
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </div>
            )}
          {ranges
            ? groupes.length > villes && (
                <button type="button" className="button outline wide place-more" onClick={() => setVilles((v) => v + VILLES)}>
                  {t('Voir plus de villes', 'Show more cities', 'عرض المزيد من المدن')}
                </button>
              )
            : results.length > shown && (
                <button type="button" className="button outline wide place-more" onClick={() => setShown((v) => v + STEP)}>
                  {t('Voir plus d’adresses', 'Show more places', 'عرض المزيد من العناوين')}
                </button>
              )}
          <Link className="dd-all place-suggest" href="/proposer" prefetch={false}>
            {t('Une adresse manque ? Proposez-la', 'Missing a place? Suggest it', 'عنوان ناقص؟ اقترحه')} <span aria-hidden="true">›</span>
          </Link>
            {foot}
          </div>
        </div>
      </section>
    </div>
  )
}
