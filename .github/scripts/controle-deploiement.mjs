/**
 * Contrôle court après une mise en ligne (22 déc. 2026) : six lectures, sans navigateur ni secret, en quelques secondes.
 * Il ne passe que par les adresses que le pare-feu ouvre aux machines : la protection anti-robots reste entière.
 * Les parcours complets (menus, formulaires, comptes) sont joués par la CI, sur une base neuve, avant chaque fusion.
 * Usage : node .github/scripts/controle-deploiement.mjs https://www.mydalil.com [production]
 */
const base = process.argv[2]?.replace(/\/$/, '')
const production = process.argv[3] === 'production'
if (!base) throw new Error('Adresse à contrôler absente.')

const rpc = (method, params) => ({
  method: 'POST',
  headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
})

/** [ce que ça prouve, chemin, requête, test du contenu] */
const CHECKS = [
  ['La page d’accueil s’affiche', '/?veille=1', {}, (t) => /<h1[\s>]/i.test(t) && /dalil/i.test(t)],
  ['Les règles pour les robots répondent', '/robots.txt', {}, (t) => /user-agent/i.test(t) && (production || /^disallow: \/\s*$/im.test(t))],
  ['Le plan du site répond', '/sitemap.xml', {}, (t) => /<sitemapindex/i.test(t)],
  ['La recherche lit la base', '/api/mcp', rpc('tools/call', { name: 'rechercher', arguments: { texte: 'pharmacie', limite: 3 } }), (t) => /"structuredContent"/.test(t) && !/"isError":\s*true/.test(t)],
  ['L’accès des IA est décrit', '/.well-known/oauth-protected-resource', {}, (t) => /"resource"/.test(t)],
  ['Le bot refuse un inconnu', '/api/telegram', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }, null, production ? [401] : [401, 503]],
]

async function check([titre, path, init, ok, statuts = [200]]) {
  let detail = ''
  // Trois essais : juste après la mise en ligne, le domaine peut encore changer de version.
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise((r) => setTimeout(r, 10_000))
    try {
      const r = await fetch(base + path, { ...init, redirect: 'manual', signal: AbortSignal.timeout(20_000) })
      const text = await r.text()
      if (statuts.includes(r.status) && (!ok || ok(text))) return { titre, ok: true }
      const mitige = r.headers.get('x-vercel-mitigated')
      detail = `HTTP ${r.status}${mitige ? ` (pare-feu : ${mitige})` : ''} ${text.slice(0, 160).replace(/\s+/g, ' ')}`
    } catch (e) {
      detail = String(e?.message ?? e)
    }
  }
  return { titre, ok: false, detail }
}

const results = await Promise.all(CHECKS.map(check))
for (const r of results) console.log(r.ok ? `✅ ${r.titre}` : `::error::${r.titre} — ÉCHEC : ${r.detail}`)
if (results.some((r) => !r.ok)) process.exit(1)
