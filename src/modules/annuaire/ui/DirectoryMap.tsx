'use client'

import { useEffect, useRef, useState } from 'react'
import { useLang } from '@/platform/ui/lang'
import * as maplibregl from 'maplibre-gl'
import { urbanMapStyle, installUrbanPoi } from './urbanMapStyle'
import { directionsUrl } from '../directions'
import type { GeoJSONSource, Map as MLMap } from 'maplibre-gl'
import { Icon } from '@/platform/ui/Icon'
import { DROP_COLORS, addDrops, densest, dropColor, dropId, iconOf, kmOf, toneIndex } from './mapDrops'
import 'maplibre-gl/dist/maplibre-gl.css'

type Pin = { slug: string; name: string; category: string; metier?: string; city: string; pos: [number, number] | null; exact: boolean }

/**
 * Carte des adresses : fond OpenFreeMap (libre, sans clé ni compte, données OpenStreetMap), moteur MapLibre.
 * Les adresses proches se regroupent en bulles chiffrées qui s’ouvrent au zoom, dans la couleur du métier si elles ont toutes
 * le même ; goutte pleine = position exacte, goutte blanche = centre de la ville (en attente de vérification sur place).
 */
const ALGERIA: [[number, number], [number, number]] = [
  [-8.7, 19],
  [12, 37.2],
]
const GREEN = '#006b3c'
// OpenFreeMap « Liberty » (gratuit, sans clé, usage commercial permis), en clair comme en sombre :
// c’est le plan le plus détaillé (rues, bâtiments, lieux) — le style « Dark » en montrait beaucoup moins (Rad, 2026-11-01).
const styleUrl = () => 'https://tiles.openfreemap.org/styles/liberty'
// Noms de la carte en français, arabe ou anglais (Rad, 2026-10-30) ; repli : lettres latines, puis nom local.
type MapLang = 'fr' | 'ar' | 'en'
const LANG_KEY = 'dalil-map-lang'
const LABELS: Record<MapLang, unknown[]> = {
  fr: ['coalesce', ['get', 'name:fr'], ['get', 'name:latin'], ['get', 'name']],
  en: ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']],
  ar: ['coalesce', ['get', 'name:ar'], ['get', 'name']],
}
const initialLang = (): MapLang => {
  const path = window.location.pathname
  const fromPath: MapLang | null = path === '/ar' || path.startsWith('/ar/') ? 'ar' : path === '/en' || path.startsWith('/en/') ? 'en' : null
  try {
    if (fromPath) {
      localStorage.setItem(LANG_KEY, fromPath)
      return fromPath
    }
    const v = localStorage.getItem(LANG_KEY)
    if (v === 'ar' || v === 'en' || v === 'fr') return v
  } catch {}
  return fromPath ?? 'fr'
}
const applyLabels = (m: MLMap, lang: MapLang) => {
  for (const l of m.getStyle().layers)
    if (l.type === 'symbol' && /name/.test(JSON.stringify(l.layout?.['text-field'] ?? '')) && l.source !== 'places') m.setLayoutProperty(l.id, 'text-field', LABELS[lang] as maplibregl.ExpressionSpecification)
}
const MAP_ARIA: Record<MapLang, { box: string; one: string }> = { fr: { box: 'Langue de la carte', one: 'Carte en' }, en: { box: 'Map language', one: 'Map in' }, ar: { box: 'لغة الخريطة', one: 'الخريطة بـ' } }
/** Choix de la langue de la carte : FR · ع · EN, mémorisé pour les autres cartes du site. */
class LangControl implements maplibregl.IControl {
  private box?: HTMLDivElement
  constructor(private get: () => MapLang, private set: (l: MapLang) => void, private page: MapLang) {}
  onAdd() {
    const box = document.createElement('div')
    box.className = 'maplibregl-ctrl maplibregl-ctrl-group map-lang'
    box.setAttribute('role', 'group')
    box.setAttribute('aria-label', MAP_ARIA[this.page].box)
    for (const [code, label, name] of [['fr', 'FR', 'Français'], ['ar', 'ع', 'العربية'], ['en', 'EN', 'English']] as const) {
      const b = document.createElement('button')
      b.type = 'button'
      b.textContent = label
      b.title = name
      b.setAttribute('aria-label', `${MAP_ARIA[this.page].one} ${name}`)
      b.setAttribute('aria-pressed', String(this.get() === code))
      b.onclick = () => {
        this.set(code)
        box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
      }
      box.appendChild(b)
    }
    this.box = box
    return box
  }
  onRemove() {
    this.box?.remove()
  }
}
const toGeoJSON = (places: Pin[]): GeoJSON.FeatureCollection => ({
  type: 'FeatureCollection',
  features: places
    .filter((p) => p.pos)
    .map((p) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [p.pos![1], p.pos![0]] },
      properties: { slug: p.slug, drop: dropId(iconOf(p), p.exact), tone: toneIndex(iconOf(p)) },
    })),
})

/** Bulle d’un seul métier : sa couleur ; métiers mélangés : vert DALIL. */
const CLUSTER_COLOR = ['case', ['==', ['get', 'tmin'], ['get', 'tmax']], ['match', ['get', 'tmin'], ...DROP_COLORS.flatMap((c, i) => [i + 1, c]), GREEN], GREEN] as unknown as maplibregl.ExpressionSpecification
const RADIUS = (more = 0) => ['step', ['get', 'point_count'], 17 + more, 10, 21 + more, 50, 26 + more, 150, 32 + more] as unknown as maplibregl.ExpressionSpecification

function addLayers(m: MLMap, data: GeoJSON.FeatureCollection) {
  if (m.getSource('places')) return
  m.addSource('places', { type: 'geojson', data, cluster: true, clusterRadius: 50, clusterMaxZoom: 13, clusterProperties: { tmin: ['min', ['get', 'tone']], tmax: ['max', ['get', 'tone']] } })
  const only: maplibregl.FilterSpecification = ['has', 'point_count']
  m.addLayer({ id: 'cluster-halo', type: 'circle', source: 'places', filter: only, paint: { 'circle-color': CLUSTER_COLOR, 'circle-opacity': 0.2, 'circle-radius': RADIUS(8) } })
  m.addLayer({ id: 'clusters', type: 'circle', source: 'places', filter: only, paint: { 'circle-color': CLUSTER_COLOR, 'circle-radius': RADIUS(), 'circle-stroke-width': 3, 'circle-stroke-color': '#ffffff' } })
  m.addLayer({
    id: 'cluster-count',
    type: 'symbol',
    source: 'places',
    filter: only,
    layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 14, 'text-allow-overlap': true },
    paint: { 'text-color': '#ffffff' },
  })
  m.addLayer({
    id: 'place',
    type: 'symbol',
    source: 'places',
    filter: ['!', only],
    layout: { 'icon-image': ['get', 'drop'], 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'symbol-z-order': 'viewport-y' },
  })
}

/** Caméra pour une liste d’adresses : une seule → centrée dessus ; plusieurs → toutes visibles ; aucune → l’Algérie. */
function camera(list: Pin[], zoom?: number, me?: [number, number] | null, all = false): { center: [number, number]; zoom: number } | { bounds: maplibregl.LngLatBoundsLike; fitBoundsOptions: maplibregl.FitBoundsOptions } {
  const located = list.filter((p) => p.pos)
  if (located.length === 1) return { center: [located[0].pos![1], located[0].pos![0]], zoom: zoom ?? (located[0].exact ? 15 : 11) }
  // « Autour de moi » : la personne et ses adresses les plus proches, au niveau des rues.
  if (me) {
    const b = new maplibregl.LngLatBounds([me[1], me[0]], [me[1], me[0]])
    for (const p of [...located].sort((x, y) => kmOf(me, x.pos!) - kmOf(me, y.pos!)).slice(0, 6)) b.extend([p.pos![1], p.pos![0]])
    return { bounds: b, fitBoundsOptions: { padding: { top: 70, bottom: 60, left: 60, right: 60 }, maxZoom: 15, duration: 0 } }
  }
  const street = !all && zoom == null && densest(located)
  if (street) return street
  if (located.length > 1) {
    const b = new maplibregl.LngLatBounds()
    for (const p of located) b.extend([p.pos![1], p.pos![0]])
    // Liste locale (une wilaya, une ville) : cadrée sur ses adresses. Liste nationale : vue de l’Algérie, moins de tuiles et de libellés à charger.
    const wide = b.getEast() - b.getWest() > 6 || b.getNorth() - b.getSouth() > 4
    if (!wide) return { bounds: b, fitBoundsOptions: { padding: 48, maxZoom: 12, duration: 0 } }
  }
  return { bounds: ALGERIA, fitBoundsOptions: { padding: 24, duration: 0 } }
}

/** Choix faits sur la carte d’une liste : la fiche ouverte, la fiche survolée dans la liste, la position de la personne. */
export type MapList = { active?: string | null; picked?: string | null; me?: [number, number] | null; all?: boolean; open?: boolean; onPick: (slug: string | null) => void }

/** Repère posé par-dessus la carte : la goutte animée de la fiche praticien, dans la couleur du métier, ou la position de la personne. */
function liveMarker(m: MLMap, at: [number, number], color: string | null, glyph = ''): maplibregl.Marker {
  const el = document.createElement('div')
  el.className = color ? 'map-live' : 'map-me'
  el.setAttribute('aria-hidden', 'true')
  if (color) {
    el.style.setProperty('--ic', color)
    // Dessin du site (Icon), jamais une donnée de fiche.
    el.innerHTML = `<svg viewBox="0 0 24 24">${glyph}</svg>`
  }
  return new maplibregl.Marker({ element: el, anchor: color ? 'bottom' : 'center' }).setLngLat([at[1], at[0]]).addTo(m)
}

/** `itineraire` (fiche d’un seul lieu) : toute la carte fait comme le bouton « Itinéraire », et le lieu n’a qu’un seul repère. */
export function DirectoryMap({ places, zoom, itineraire, list }: { places: Pin[]; zoom?: number; itineraire?: string | null; list?: MapList }) {
  const locale = useLang()
  const [unavailable, setUnavailable] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<MLMap | null>(null)
  const data = useRef<GeoJSON.FeatureCollection>(toGeoJSON(places))
  const marker = useRef<maplibregl.Marker | null>(null)
  const mounted = useRef(false)
  const sprite = useRef<HTMLDivElement>(null)
  const pick = useRef(list?.onPick)
  const onPick = list?.onPick
  useEffect(() => {
    pick.current = onPick
  }, [onPick])
  const icons = list ? [...new Set(places.map(iconOf))].sort() : []
  const iconKey = icons.join()
  const glyphs = () => new Map([...(sprite.current?.querySelectorAll<HTMLElement>('[data-icon]') ?? [])].map((e) => [e.dataset.icon!, e.querySelector('svg')?.innerHTML ?? '']))
  /** Repère d’une adresse seule (vert plein : position exacte ; vert clair : approximative). Ne bouge jamais la caméra. */
  const pin = (m: MLMap, list: Pin[]) => {
    marker.current?.remove()
    marker.current = null
    const one = !pick.current && list.length === 1 && list[0].pos ? list[0] : null
    if (!one) return
    marker.current = new maplibregl.Marker({ color: one.exact ? GREEN : '#7fb89a' }).setLngLat([one.pos![1], one.pos![0]]).addTo(m)
    // Le repère fait comme « Itinéraire » : ouvre le trajet vers l’adresse.
    const el = marker.current.getElement()
    const go = () => window.open(itineraire ?? directionsUrl(one.pos!), '_blank', 'noopener')
    el.style.cursor = 'pointer'
    el.setAttribute('role', 'link')
    el.setAttribute('tabindex', '0')
    el.setAttribute('aria-label', `Itinéraire vers ${one.name}`)
    el.title = 'Itinéraire'
    el.addEventListener('click', (e) => { e.stopPropagation(); go() })
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') go() })
  }

  useEffect(() => {
    if (!box.current || map.current) return
    // Worker servi depuis public/ (copié au build) : sans lui, aucune tuile ne se dessine.
    maplibregl.setWorkerUrl(`/maplibre-gl-worker.mjs?v=${maplibregl.getVersion()}`)
    // Caméra posée dès la création, à partir des adresses : un seul jeu de tuiles, aucun recadrage au chargement.
    let m: MLMap
    try {
      m = new maplibregl.Map({ container: box.current, maxZoom: 19, maxPitch: 0, ...camera(places, zoom, list?.me), scrollZoom: false, touchZoomRotate: true, dragRotate: false, touchPitch: false, attributionControl: { compact: true }, locale: { 'CooperativeGesturesHandler.MobileHelpText': { fr: 'Deux doigts pour bouger la carte', en: 'Use two fingers to move the map', ar: 'استخدم إصبعين لتحريك الخريطة' }[locale] } })
    } catch (error) {
      // Certains navigateurs refusent WebGL2. La liste et la fiche doivent rester utilisables.
      if (!(error instanceof Error) || !/webgl|GPUInitialization/i.test(error.name + error.message)) throw error
      setUnavailable(true)
      return
    }
    m.touchZoomRotate.disableRotation()
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left')
    let lang = initialLang()
    m.addControl(
      new LangControl(
        () => lang,
        (l) => {
          lang = l
          try {
            localStorage.setItem(LANG_KEY, l)
          } catch {}
          applyLabels(m, l)
        },
        locale,
      ),
      'top-right',
    )
    m.on('style.load', () => {
      installUrbanPoi(m)
      applyLabels(m, lang)
      if (itineraire || !pick.current) return
      void addDrops(m, glyphs()).then(() => map.current === m && addLayers(m, data.current))
    })
    if (itineraire) {
      // Glisser et zoomer restent possibles : MapLibre n’envoie « click » que pour un appui simple.
      m.on('click', () => window.open(itineraire, '_blank', 'noopener'))
      m.getCanvas().style.cursor = 'pointer'
    }
    m.on('click', 'clusters', async (e) => {
      const f = e.features?.[0]
      if (!f) return
      e.preventDefault()
      const z = await (m.getSource('places') as GeoJSONSource).getClusterExpansionZoom(f.properties.cluster_id as number)
      m.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom: z })
    })
    m.on('click', 'place', (e) => {
      const f = e.features?.[0]
      if (!f) return
      e.preventDefault()
      pick.current?.(String(f.properties.slug))
    })
    // Un appui à côté des repères referme la fiche ouverte.
    m.on('click', (e) => !e.defaultPrevented && pick.current?.(null))
    for (const id of ['clusters', 'place']) {
      m.on('mouseenter', id, () => (m.getCanvas().style.cursor = 'pointer'))
      m.on('mouseleave', id, () => (m.getCanvas().style.cursor = ''))
    }
    m.setStyle(styleUrl(), { transformStyle: (_previous, next) => urbanMapStyle(next) })
    map.current = m
    pin(m, places)
    // Le cadre peut changer de taille (carte ouverte sur mobile, rotation) : la carte suit.
    const ro = new ResizeObserver(() => m.resize())
    ro.observe(box.current)
    return () => {
      ro.disconnect()
      m.remove()
      map.current = null
    }
    // Création unique : la caméra initiale vient du premier rendu ; les rendus suivants passent par l’effet ci-dessous.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const m = map.current
    data.current = toGeoJSON(places)
    // Premier rendu : la caméra et le repère sont déjà posés à la création.
    if (!mounted.current) {
      mounted.current = true
      return
    }
    if (!m) return
    if (pick.current) void addDrops(m, glyphs()).then(() => (m.getSource('places') as GeoJSONSource | undefined)?.setData(data.current))
    const c = camera(places, zoom, list?.me, list?.all)
    if ('center' in c) m.jumpTo(c)
    else m.fitBounds(c.bounds, c.fitBoundsOptions)
    pin(m, places)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [places, zoom, list?.me, list?.all, iconKey])

  // Au téléphone, dans le bandeau : un doigt fait défiler la page, deux doigts bougent la carte. En plein écran : un doigt suffit.
  const banner = Boolean(list) && !list?.open
  useEffect(() => {
    const m = map.current
    if (!m || !window.matchMedia('(pointer: coarse)').matches) return
    if (banner) m.cooperativeGestures.enable()
    else m.cooperativeGestures.disable()
  }, [banner])

  // Fiche ouverte depuis la carte : son repère reste visible à côté de la carte de visite.
  const picked = list?.picked ? places.find((p) => p.slug === list.picked) : null
  useEffect(() => {
    const m = map.current
    if (!m || !picked?.pos) return
    const small = m.getContainer().clientWidth < 760
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    m.easeTo({ center: [picked.pos[1], picked.pos[0]], offset: small ? [0, list?.open ? -80 : -25] : [170, 20], duration: still ? 0 : 450 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked?.slug])

  // Position de la personne, et adresse survolée dans la liste ou ouverte sur la carte.
  const me = list?.me
  useEffect(() => {
    if (!map.current || !me) return
    const mk = liveMarker(map.current, me, null)
    return () => void mk.remove()
  }, [me])
  const active = list?.active ? places.find((p) => p.slug === list.active) : null
  useEffect(() => {
    const m = map.current
    if (!m || !active?.pos) return
    const icon = iconOf(active)
    const mk = liveMarker(m, active.pos, dropColor(icon), glyphs().get(icon))
    return () => void mk.remove()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.slug])

  if (unavailable) {
    const pin = places.length === 1 && places[0].exact ? places[0].pos : null
    return (
      <div className="leaflet-box map-unavailable" role="status">
        <p>{{ fr: 'Carte indisponible sur ce navigateur.', en: 'Map unavailable in this browser.', ar: 'الخريطة غير متاحة في هذا المتصفح.' }[locale]}</p>
        {pin && <a className="button outline" href={directionsUrl(pin)} target="_blank" rel="noopener noreferrer">
          {{ fr: 'Ouvrir l’itinéraire', en: 'Open directions', ar: 'عرض الاتجاهات' }[locale]}
        </a>}
      </div>
    )
  }
  return (
    <>
      <div ref={box} className="leaflet-box" />
      {list && (
        <div ref={sprite} hidden>
          {icons.map((i) => (
            <span key={i} data-icon={i}>
              <Icon name={i} />
            </span>
          ))}
        </div>
      )}
    </>
  )
}
