'use client'

import { useEffect, useRef, useState } from 'react'
import { simpleClean } from '@/platform/ai/clean'
import type { Lang } from '@/platform/i18n'
import { TOUTES_LES_VILLES, autourVille, changeVille, corrigeDictee, nomVille, villesProches } from '@/platform/referentiel/voix'
import { Icon } from '@/platform/ui/Icon'

const T = {
  fr: { panel: 'Recherche à la voix', listening: 'Je vous écoute', example: 'Par exemple : « dentiste à Alger ».', hint: (v: string) => `Une erreur ? Dites « non, à ${v} ».`, replaced: 'remplacé par', undo: 'Annuler', check: 'C’est bien ça ?', yes: 'Oui', change: 'Changer de ville', which: 'Quelle ville ?', all: 'Toutes les wilayas' },
  en: { panel: 'Voice search', listening: 'Listening', example: 'For example: “dentist in Algiers”.', hint: (v: string) => `A mistake? Say “no, in ${v}”.`, replaced: 'replaced by', undo: 'Undo', check: 'Is this right?', yes: 'Yes', change: 'Change city', which: 'Which city?', all: 'All wilayas' },
  ar: { panel: 'البحث بالصوت', listening: 'أنا أستمع إليك', example: 'مثلًا: «طبيب أسنان في الجزائر».', hint: (v: string) => `خطأ؟ قل: «لا، في ${v}».`, replaced: 'عُوّضت بـ', undo: 'تراجع', check: 'هل هذا صحيح؟', yes: 'نعم', change: 'تغيير المدينة', which: 'أي مدينة؟', all: 'كل الولايات' },
}

/**
 * Recherche à la voix (maquette validée par Rad, 23 déc. 2026) : texte en direct, ville en évidence, correction parlée
 * (« non, à Sétif ») avec retour possible, puis « C’est bien ça ? » avant de chercher. Sans ville, rien à vérifier : la recherche
 * part. La langue est reconnue seule : aucun nom de langue n’est écrit (demande de Rad).
 */
export default function VoicePanel({ lang, raw, live, onStop, onShow, onPlain, onGo }: { lang: Lang; raw: string; live: boolean; onStop: () => void; onShow: (text: string) => void; onPlain: (text: string, focus?: boolean) => void; onGo: (text: string) => void }) {
  const t = T[lang]
  // Phrase choisie à la main (retour en arrière) : elle remplace ce que la dictée rendra ensuite.
  const [fixed, setFixed] = useState<string | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [all, setAll] = useState(false)
  const yes = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const heard = corrigeDictee(raw)
  const text = fixed ?? (live ? heard.texte.charAt(0).toLocaleUpperCase('fr') + heard.texte.slice(1) : simpleClean(heard.texte))
  const city = autourVille(text)
  const listening = live && fixed === null && !choosing
  const plain = !listening && !live && !city
  useEffect(() => {
    if (plain) onGo(text)
    // Une seule fois, à la fin d’une dictée sans ville.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plain])
  // Dictée finie : la barre montre la même phrase que le panneau.
  useEffect(() => {
    if (!listening && !plain) onShow(text)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listening, plain, text])
  const asking = !listening && !choosing && Boolean(city)
  useEffect(() => {
    if (asking) yes.current?.focus({ preventScroll: true })
  }, [asking])
  // Les boutons restent entiers à l’écran, sur ordinateur aussi.
  useEffect(() => {
    if (asking || choosing) box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [asking, choosing, all])
  // Échap ou un appui ailleurs : la phrase reste dans la barre, modifiable au clavier.
  useEffect(() => {
    const leave = (focus: boolean) => (onStop(), onPlain(text, focus))
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      leave(true)
    }
    const tap = (e: PointerEvent) => !box.current?.closest('.search-wrap')?.contains(e.target as Node) && leave(false)
    document.addEventListener('keydown', key, true)
    document.addEventListener('pointerdown', tap)
    return () => {
      document.removeEventListener('keydown', key, true)
      document.removeEventListener('pointerdown', tap)
    }
  })
  if (plain) return null

  const choose = () => {
    setFixed(simpleClean(text))
    setChoosing(true)
    onStop()
  }
  const undo = () => {
    setFixed(heard.avant && simpleClean(heard.avant))
    onStop()
  }
  const removed = heard.retire && fixed === null ? heard.retire : null
  // Une ville remplace une ville : noms officiels ; sinon les mots retirés.
  const before = removed ? (autourVille(removed) && !removed.includes(' ') ? nomVille(autourVille(removed)!.nom, lang) : removed) : null
  const other = city ? nomVille(villesProches(city.nom, 1)[0], lang) : null
  const cities = all ? [...TOUTES_LES_VILLES].sort((a, b) => nomVille(a, lang).localeCompare(nomVille(b, lang), lang)) : city ? villesProches(city.nom) : []

  return (
    <div ref={box} className="voice-panel" role="group" aria-label={t.panel}>
      <div className="voice-top">
        <span>{choosing ? t.which : listening ? t.listening : t.check}</span>
        {listening && (
          <span className="voice-wave" aria-hidden="true">
            <i /><i /><i /><i /><i /><i />
          </span>
        )}
      </div>
      {choosing ? (
        <div className={`voice-cities${all ? ' is-all' : ''}`}>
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
      ) : (
        <>
          <p className="voice-text" dir="auto" aria-live="polite">
            {city ? (
              <>
                {city.avant}{' '}
                <button type="button" className="voice-city" onClick={choose} aria-label={`${city.ville} : ${t.change}`}>
                  <Icon name="pin" />
                  {city.ville}
                </button>
                {city.apres && ` ${city.apres}`}
              </>
            ) : (
              text
            )}
            {listening && <span className="voice-caret" aria-hidden="true" />}
          </p>
          {listening && (before && city ? (
            <p className="voice-note">
              <s>{before}</s> {t.replaced} {nomVille(city.nom, lang)} ·{' '}
              <button type="button" onClick={undo}>
                {t.undo}
              </button>
            </p>
          ) : city && other ? (
            <p className="voice-note">{t.hint(other)}</p>
          ) : (
            !text && <p className="voice-note">{t.example}</p>
          ))}
          {asking && (
            <div className="voice-actions">
              <button ref={yes} type="button" className="is-yes" onClick={() => onGo(text)}>
                {t.yes}
              </button>
              <button type="button" onClick={choose}>
                {t.change}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
