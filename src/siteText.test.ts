import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { CATEGORY_T, SECTOR_T } from '@/platform/i18n'
import { SITE_CLIENT, SITE_SERVER } from '@/platform/i18n/siteText'
import { DASH_TEXT } from '@/platform/i18n/tableaux'
import { METIERS } from './modules/annuaire/appellation'
import { LABELS } from './modules/recherche/metiers'

/**
 * Pages publiques en anglais et en arabe (22 déc. 2026, demande de Rad) : tout texte écrit dans `tx('…')` ou `<Tx>` a ses deux
 * traductions, avec les mêmes variables. Un texte de composant client est dans `SITE_CLIENT`, seul dictionnaire envoyé au navigateur.
 */
const files = (p: string): string[] => (statSync(p).isDirectory() ? readdirSync(p).flatMap((f) => files(join(p, f))) : /\.tsx?$/.test(p) && !/\.test\.tsx?$/.test(p) ? [p] : [])
const client = new Set<string>()
const server = new Set<string>()
for (const f of files(join(process.cwd(), 'src'))) {
  const src = readFileSync(f, 'utf8')
  if (!/\btx\(|<Tx>/.test(src)) continue
  const isClient = /^\s*['"]use client/.test(src)
  const literals = (n: ts.Node, into: Set<string>): void => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) into.add(n.text)
    else if (ts.isConditionalExpression(n)) [n.whenTrue, n.whenFalse].forEach((x) => literals(x, into))
    else if (ts.isParenthesizedExpression(n)) literals(n.expression, into)
    else if (ts.isBinaryExpression(n)) [n.left, n.right].forEach((x) => literals(x, into))
  }
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && n.expression.getText() === 'tx' && n.arguments[0]) literals(n.arguments[0], isClient ? client : server)
    if (ts.isJsxElement(n) && n.openingElement.tagName.getText() === 'Tx') for (const c of n.children) if (ts.isJsxExpression(c) && c.expression) literals(c.expression, client)
    ts.forEachChild(n, visit)
  }
  visit(ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX))
}
const words = (s: string) => /[A-Za-zÀ-ÿ]{2}/.test(s.replace(/\{\w+\}/g, ''))
const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
const elsewhere = new Set([...Object.keys(DASH_TEXT), ...Object.keys(CATEGORY_T), ...Object.keys(SECTOR_T)])

describe('pages publiques traduites', () => {
  it('trouve les textes des pages', () => {
    expect(client.size).toBeGreaterThan(300)
    expect(server.size).toBeGreaterThan(300)
  })
  it('chaque texte a son anglais et son arabe', () => {
    expect([...client].filter((s) => words(s) && !SITE_CLIENT[s])).toEqual([])
    expect([...server].filter((s) => words(s) && !SITE_CLIENT[s] && !SITE_SERVER[s] && !elsewhere.has(s))).toEqual([])
  })
  it('chaque métier des résultats a son anglais et son arabe', () => {
    // Au singulier, il s’affiche aussi dans les propositions du navigateur.
    expect(METIERS.filter((s) => !SITE_CLIENT[s])).toEqual([])
    expect(LABELS.filter((s) => !SITE_CLIENT[s] && !SITE_SERVER[s] && !elsewhere.has(s))).toEqual([])
  })
  it('les variables sont les mêmes et l’arabe est écrit en arabe', () => {
    for (const [fr, [en, ar]] of Object.entries({ ...SITE_CLIENT, ...SITE_SERVER })) {
      expect(en.trim() && ar.trim(), fr).toBeTruthy()
      expect([vars(en), vars(ar)], fr).toEqual([vars(fr), vars(fr)])
      if (/[a-zà-ÿ]{4}/.test(fr.replace(/\{\w+\}/g, '')) && en !== fr && en !== ar) expect(ar, fr).toMatch(/[؀-ۿ]/)
    }
  })
})
