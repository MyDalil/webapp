import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DASH_TEXT } from '@/platform/i18n/tableaux'
import { DASH_SOURCES, extractLabels } from '@/platform/i18n/tableauxLabels'
import { fill, makeT } from '@/platform/shell/dashboard/textCore'

/**
 * Tableaux de bord en français, anglais et arabe (11 déc. 2026, demande de Rad) : chaque libellé des deux tableaux de
 * bord a sa traduction anglaise et arabe dans la copie du code, avec les mêmes variables ; rien n’est laissé en français.
 */
const files = (p: string): string[] => (statSync(p).isDirectory() ? readdirSync(p).flatMap((f) => files(join(p, f))) : /\.(ts|tsx)$/.test(p) && !/\.test\.ts$/.test(p) ? [p] : [])
const labels = new Set<string>()
for (const s of DASH_SOURCES) for (const f of files(join(process.cwd(), s))) for (const l of extractLabels(readFileSync(f, 'utf8'))) labels.add(l)
// Catalogue des activités (formulaire « Ajouter une prestation », titres des missions), lu dans le fichier source.
const catalogue = readFileSync(join(process.cwd(), 'src/modules/services/activities.ts'), 'utf8').split('export const CATEGORIES')[1].split('] as const satisfies')[0]
for (const m of catalogue.matchAll(/label: '([^']+)'/g)) labels.add(m[1])
for (const m of catalogue.matchAll(/\['[\w-]+', '([^']+)'\]/g)) labels.add(m[1])
const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe('tableaux de bord traduits', () => {
  it('trouve les libellés des deux tableaux de bord', () => {
    expect(labels.size).toBeGreaterThan(400)
    expect(labels.has('Bonjour {nom}.')).toBe(true)
    expect(labels.has('Prochains rendez-vous')).toBe(true)
  })
  it('chaque libellé a son anglais et son arabe, avec les mêmes variables', () => {
    const missing = [...labels].filter((l) => !DASH_TEXT[l]?.en?.trim() || !DASH_TEXT[l]?.ar?.trim())
    expect(missing).toEqual([])
    for (const l of labels) for (const lang of ['en', 'ar'] as const) expect(vars(DASH_TEXT[l][lang]), `${lang} : ${l}`).toEqual(vars(l))
  })
  it('l’arabe est écrit en arabe', () => {
    for (const l of labels) if (/[A-Za-zÀ-ÿ]{3}/.test(l.replace(/\{\w+\}/g, '')) && !/^(DALIL|Instagram|Facebook|Outlook|Google Agenda|QR code|Email|Ramadan|Logo|Premium|Pro)/.test(l)) expect(DASH_TEXT[l].ar, l).toMatch(/[؀-ۿ]/)
  })
  it('remplace les variables et retombe sur le français', () => {
    const t = makeT({ 'Bonjour {nom}.': 'Hello {nom}.' })
    expect(t('Bonjour {nom}.', { nom: 'Lina' })).toBe('Hello Lina.')
    expect(t('Inconnu {n}', { n: 2 })).toBe('Inconnu 2')
    expect(fill('{a} et {b}', { a: 1 })).toBe('1 et {b}')
  })
})
