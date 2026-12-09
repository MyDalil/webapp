'use client'

import type { JSONFieldClientComponent } from 'payload'
import { useField } from '@payloadcms/ui'
import { lireContenu, lireReponses } from '../contenu'

/**
 * Affichage lisible des champs JSON d’une demande dans /admin (9 déc. 2026, demande de Rad) : le texte d’un email
 * avec ses vrais retours à la ligne, au lieu de l’éditeur de code (« \n », guillemets, accolades). Lecture seule :
 * la valeur reste celle de la base. Texte brut seulement (jamais de HTML d’un tiers).
 */
const box = { margin: '0 0 24px' } as const
const titre = { display: 'block', marginBottom: 8, fontSize: 13, color: 'var(--theme-elevation-800)' } as const
const carte = {
  border: '1px solid var(--theme-elevation-150)',
  borderRadius: 4,
  background: 'var(--theme-input-bg, var(--theme-elevation-0))',
  padding: '12px 14px',
  fontSize: 14,
  lineHeight: 1.55,
} as const
const vide = { margin: 0, fontSize: 13, color: 'var(--theme-elevation-500)' } as const

export const ContenuRecu: JSONFieldClientComponent = ({ path, field }) => {
  const { value } = useField<unknown>({ path: path ?? field.name })
  const { lignes, texte } = lireContenu(value)
  return (
    <div style={box}>
      <span style={titre}>{typeof field.label === 'string' ? field.label : 'Contenu reçu'}</span>
      {!lignes.length && !texte ? (
        <p style={vide}>Aucun contenu.</p>
      ) : (
        <div style={carte}>
          {lignes.length ? (
            <dl style={{ margin: texte ? '0 0 12px' : 0, display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '4px 12px' }}>
              {lignes.map((l) => (
                <div key={l.label} style={{ display: 'contents' }}>
                  <dt style={{ color: 'var(--theme-elevation-500)' }}>{l.label}</dt>
                  <dd style={{ margin: 0, overflowWrap: 'anywhere' }}>{l.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {texte ? (
            <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', ...(lignes.length ? { borderTop: '1px solid var(--theme-elevation-100)', paddingTop: 12 } : {}) }}>{texte}</div>
          ) : null}
        </div>
      )}
    </div>
  )
}

export const ReponsesEnvoyees: JSONFieldClientComponent = ({ path, field }) => {
  const { value } = useField<unknown>({ path: path ?? field.name })
  const reponses = lireReponses(value)
  return (
    <div style={box}>
      <span style={titre}>{typeof field.label === 'string' ? field.label : 'Réponses envoyées'}</span>
      {!reponses.length ? (
        <p style={vide}>Aucune réponse envoyée.</p>
      ) : (
        reponses.map((r, i) => (
          <div key={i} style={{ ...carte, marginBottom: 8 }}>
            <div style={{ fontSize: 12, color: 'var(--theme-elevation-500)', marginBottom: 6 }}>
              {r.date} · {r.auteur} · {r.envoyee ? 'envoyée' : 'non envoyée'}
            </div>
            <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{r.texte}</div>
          </div>
        ))
      )}
    </div>
  )
}
