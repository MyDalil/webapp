'use client'

import { useEffect, useRef, useState } from 'react'
import { useLang } from '@/platform/ui/lang'
import { langPath } from '@/platform/i18n'
import * as maplibregl from 'maplibre-gl'
import { urbanMapStyle, installUrbanPoi } from './urbanMapStyle'
import { directionsUrl } from '../directions'
import type { GeoJSONSource, Map as MLMap } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'

type Pin = { slug: string; name: string; category: string; city: string; pos: [number, number] | null; exact: boolean }

/**
 * Carte des adresses : fond OpenFreeMap (libre, sans clé ni compte, données OpenStreetMap), moteur MapLibre.
 * Les adresses proches se regroupent en bulles chiffrées qui s’ouvrent au zoom ; repère plein = position exacte,
 * repère clair = centre de la ville (en attente de vérification sur place).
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
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const toGeoJSON = (places: Pin[]): GeoJSON.FeatureCollection => ({
  type: 'FeatureCollection',
  features: places
    .filter((p) => p.pos)
    .map((p) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [p.pos![1], p.pos![0]] },
      properties: { slug: p.slug, name: p.name, category: p.category, city: p.city, exact: p.exact },
    })),
})

function addLayers(m: MLMap, data: GeoJSON.FeatureCollection) {
  if (m.getSource('places')) return
  m.addSource('places', { type: 'geojson', data, cluster: true, clusterRadius: 46, clusterMaxZoom: 13 })
  m.addLayer({
    id: 'clusters',
    type: 'circle',
    source: 'places',
    filter: ['has', 'point_count'],
    paint: {
      'circle-color': GREEN,
      'circle-opacity': 0.92,
      'circle-radius': ['step', ['get', 'point_count'], 16, 10, 20, 50, 25, 150, 31],
      'circle-stroke-width': 3,
      'circle-stroke-color': '#ffffff',
    },
  })
  m.addLayer({
    id: 'cluster-count',
    type: 'symbol',
    source: 'places',
    filter: ['has', 'point_count'],
    layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-allow-overlap': true },
    paint: { 'text-color': '#ffffff' },
  })
  m.addLayer({
    id: 'place',
    type: 'circle',
    source: 'places',
    filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-color': ['case', ['get', 'exact'], GREEN, '#7fb89a'],
      'circle-radius': 8,
      'circle-stroke-width': 3,
      'circle-stroke-color': '#ffffff',
    },
  })
}

/** Caméra pour une liste d’adresses : une seule → centrée dessus ; plusieurs → toutes visibles ; aucune → l’Algérie. */
function camera(list: Pin[], zoom?: number): { center: [number, number]; zoom: number } | { bounds: maplibregl.LngLatBoundsLike; fitBoundsOptions: maplibregl.FitBoundsOptions } {
  const located = list.filter((p) => p.pos)
  if (located.length === 1) return { center: [located[0].pos![1], located[0].pos![0]], zoom: zoom ?? (located[0].exact ? 15 : 11) }
  if (located.length > 1) {
    const b = new maplibregl.LngLatBounds()
    for (const p of located) b.extend([p.pos![1], p.pos![0]])
    // Liste locale (une wilaya, une ville) : cadrée sur ses adresses. Liste nationale : vue de l’Algérie, moins de tuiles et de libellés à charger.
    const wide = b.getEast() - b.getWest() > 6 || b.getNorth() - b.getSouth() > 4
    if (!wide) return { bounds: b, fitBoundsOptions: { padding: 48, maxZoom: 12, duration: 0 } }
  }
  return { bounds: ALGERIA, fitBoundsOptions: { padding: 24, duration: 0 } }
}

/** `itineraire` (fiche d’un seul lieu) : toute la carte fait comme le bouton « Itinéraire », et le lieu n’a qu’un seul repère. */
export function DirectoryMap({ places, zoom, itineraire }: { places: Pin[]; zoom?: number; itineraire?: string | null }) {
  const locale = useLang()
  const [unavailable, setUnavailable] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<MLMap | null>(null)
  const data = useRef<GeoJSON.FeatureCollection>(toGeoJSON(places))
  const marker = useRef<maplibregl.Marker | null>(null)
  const mounted = useRef(false)
  /** Repère d’une adresse seule (vert plein : position exacte ; vert clair : approximative). Ne bouge jamais la caméra. */
  const pin = (m: MLMap, list: Pin[]) => {
    marker.current?.remove()
    marker.current = null
    const one = list.length === 1 && list[0].pos ? list[0] : null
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
      m = new maplibregl.Map({ container: box.current, maxZoom: 19, maxPitch: 0, ...camera(places, zoom), scrollZoom: false, touchZoomRotate: true, dragRotate: false, touchPitch: false, attributionControl: { compact: true } })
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
      if (!itineraire) addLayers(m, data.current)
    })
    if (itineraire) {
      // Glisser et zoomer restent possibles : MapLibre n’envoie « click » que pour un appui simple.
      m.on('click', () => window.open(itineraire, '_blank', 'noopener'))
      m.getCanvas().style.cursor = 'pointer'
    }
    m.on('click', 'clusters', async (e) => {
      const f = e.features?.[0]
      if (!f) return
      const z = await (m.getSource('places') as GeoJSONSource).getClusterExpansionZoom(f.properties.cluster_id as number)
      m.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom: z })
    })
    m.on('click', 'place', (e) => {
      const f = e.features?.[0]
      if (!f) return
      const p = f.properties as { slug: string; name: string; category: string; city: string; exact: boolean | string }
      const exact = p.exact === true || p.exact === 'true'
      new maplibregl.Popup({ offset: 14, closeButton: false })
        .setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number])
        .setHTML(`<a class="map-popup" href="${langPath(locale, '/adresses/' + encodeURIComponent(p.slug))}"><small>${escape(p.category)} · ${escape(p.city)}</small><strong>${escape(p.name)}</strong>${exact ? '' : '<em>Position approximative</em>'}</a>`)
        .addTo(m)
    })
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
    ;(m.getSource('places') as GeoJSONSource | undefined)?.setData(data.current)
    const c = camera(places, zoom)
    if ('center' in c) m.jumpTo(c)
    else m.fitBounds(c.bounds, c.fitBoundsOptions)
    pin(m, places)
  }, [places, zoom])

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
  return <div ref={box} className="leaflet-box" />
}
