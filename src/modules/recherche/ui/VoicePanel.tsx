'use client'

import { useEffect, useRef, useState } from 'react'
import { simpleClean } from '@/platform/ai/clean'
import type { Lang } from '@/platform/i18n'
import { TOUTES_LES_VILLES, autourVille, changeVille, corrigeDictee, nomVille, villesProches } from '@/platform/referentiel/voix'
import { Icon } from '@/platform/ui/Icon'

const T = {
  fr: { panel: 'Texte dicté', change: 'Changer de ville', which: 'Quelle ville ?', all: 'Toutes les wilayas' },
  en: { panel: 'Dictated text', change: 'Change city', which: 'Which city?', all: 'All wilayas' },
  ar: { panel: 'النص المُملى', change: 'تغيير المدينة', which: 'أي مدينة؟', all: 'كل الولايات' },
}

/**
 * Texte en direct sous la barre de recherche (Rad, 23 déc. 2026 : « il a juste besoin du live transcript ») : la phrase
 * s’écrit pendant qu’on parle, une correction parlée (« non, à Sétif ») la remplace, puis la recherche part seule.
 * La ville est en évidence ; un appui dessus permet de la changer.
 */
export default function VoicePanel({ lang, raw, live, onStop, onPlain, onGo }: { lang: Lang; raw: string; live: boolean; onStop: () => void; onPlain: (text: string, focus?: boolean) => void; onGo: (text: string) => void }) {
  const t = T[lang]
  /** Phrase gardée pendant le choix d’une ville : la fin de la dictée ne lance plus la recherche. */
  const [kept, setKept] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const heard = corrigeDictee(raw).texte
  const text = kept ?? (live ? heard.charAt(0).toLocaleUpperCase('fr') + heard.slice(1) : simpleClean(heard))
  const city = autourVille(text)
  const choosing = kept !== null
  const done = !live && !choosing
  useEffect(() => {
    if (done) onGo(text)
    // Une seule fois, à la fin de la phrase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done])
  useEffect(() => {
    if (choosing) box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [choosing, all])
  // Échap ou un appui ailleurs : la phrase reste dans la barre, modifiable au clavier.
  useEffect(() => {
    const leave = (focus: boolean) => (onStop(), onPlain(text, focus))
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      leave(true)
    }
    const tap = (e: PointerEvent) => !document.querySelector('.search-wrap:has(.voice-panel), .search-wrap:has(.voice-hold)')?.contains(e.target as Node) && leave(false)
    document.addEventListener('keydown', key, true)
    document.addEventListener('pointerdown', tap)
    return () => {
      document.removeEventListener('keydown', key, true)
      document.removeEventListener('pointerdown', tap)
    }
  })
  // Rien n’est encore entendu : la barre dit « Je vous écoute… », sans carte vide.
  if (!text) return <span className="voice-hold" hidden />

  const cities = all ? [...TOUTES_LES_VILLES].sort((a, b) => nomVille(a, lang).localeCompare(nomVille(b, lang), lang)) : city ? villesProches(city.nom) : []
  return (
    <div ref={box} className="voice-panel" role="group" aria-label={t.panel}>
      <p className="voice-text" dir="auto" aria-live="polite">
        {city ? (
          <>
            {city.avant}{' '}
            <button
              type="button"
              className="voice-city"
              aria-label={`${city.ville} : ${t.change}`}
              onClick={() => {
                setKept(simpleClean(text))
                onStop()
              }}
            >
              <Icon name="pin" />
              {city.ville}
            </button>
            {city.apres && ` ${city.apres}`}
          </>
        ) : (
          text
        )}
        {live && !choosing && <span className="voice-caret" aria-hidden="true" />}
      </p>
      {choosing && (
        <div className={`voice-cities${all ? ' is-all' : ''}`} role="group" aria-label={t.which}>
          {cities.map((c) => (
            <button key={c} type="button" onClick={() => onGo(changeVille(text, c, lang))}>
              {nomVille(c, lang)}
            </button>
          ))}
          {!all && (
            <button type="button" className="is-all-button" onClick={() => setAll(true)}>
              {t.all}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
