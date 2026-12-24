import 'server-only'

/** Jeton de l’utilisateur GitHub, limité au dépôt, Issues en écriture et Pull requests en lecture. */
export const LABEL = 'a-coder'
export const LABEL_EN_COURS = 'en-cours'
const API = 'https://api.github.com'

export const githubRepo = (env: Record<string, string | undefined> = process.env) => env.DALIL_GITHUB_REPO?.trim() || 'MyDalil/webapp'
export const githubConfigured = (env: Record<string, string | undefined> = process.env) => Boolean(env.DALIL_GITHUB_TOKEN?.trim())
export const macRelay = () => !githubConfigured() && githubRepo() === 'MyDalil/webapp'

type Http<T> = { status: number; data?: T }

async function gh<T>(path: string, body?: unknown): Promise<Http<T>> {
  const token = process.env.DALIL_GITHUB_TOKEN?.trim()
  if (!/^[\w.-]+\/[\w.-]+$/.test(githubRepo())) return { status: 0 }
  if (!token && !(macRelay() && body === undefined && /^\/repos\/MyDalil\/webapp\/(?:issues\?|pulls[/?])/.test(path))) return { status: 0 }
  try {
    const r = await fetch(`${API}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(8_000),
      headers: { accept: 'application/vnd.github+json', ...(token ? { authorization: `Bearer ${token}` } : {}), 'x-github-api-version': '2022-11-28', ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    return r.ok ? { status: r.status, data: (await r.json()) as T } : { status: r.status }
  } catch {
    // Une coupure, même pendant la lecture du JSON, ne dit rien sur la création côté GitHub.
    return { status: 0 }
  }
}

export const devBranch = (id: number) => `dalil/dev-${id}`
export const issueMarker = (id: number, marker: string) => `<!-- dalil-dev:v1:${id}:${marker} -->`
type Brief = { id: number; description: string; criteres?: string | null; demandeePar?: string | null; issue?: number | null }

export function issueBody(d: Brief): string {
  return [
    `Demande DALIL n° ${d.id}${d.demandeePar ? ` — demandée par ${d.demandeePar}` : ''}, lancée après validation de Rad ou Saïd.`,
    '',
    '## Besoin',
    d.description,
    ...(d.criteres ? ['', '## Critères d’acceptation', d.criteres] : []),
    '',
    '## Règles',
    '- Lire `AGENTS.md` (racine) et celui du module concerné avant de coder.',
    `- Branche ${devBranch(d.id)} depuis preview, une seule pull request vers preview. Jamais main.`,
    `- Deux lignes dans la description de la pull request : « Demande DALIL n° ${d.id} » et « Closes #${d.issue ?? '<numéro de cette issue>'} ».`,
    '- Pas de design inventé. Tests ciblés et mise à jour de `docs/agent-handoff.md`.',
  ].join('\n')
}

type Issue = {
  number: number
  html_url: string
  state: string
  labels: { name: string }[]
  user: { id: number }
  author_association: string
  body: string | null
  pull_request?: unknown
}
export type Attempt = Brief & { titre: string; marker: string; auteur: number; tentative: string }

export async function githubActor(): Promise<number | null> {
  const { data } = await gh<{ id: number }>('/user')
  return data && Number.isSafeInteger(data.id) && data.id > 0 ? data.id : null
}

function matchesIssue(d: Attempt, i: Issue): boolean {
  return !i.pull_request && Number.isSafeInteger(i.number) && i.number > 0 &&
    ['MEMBER', 'OWNER', 'COLLABORATOR'].includes(i.author_association) &&
    i.html_url === `https://github.com/${githubRepo()}/issues/${i.number}` &&
    i.user?.id === d.auteur && i.body?.split(/\r?\n/, 1)[0] === issueMarker(d.id, d.marker)
}

/** Ni le besoin, ni les noms internes, ni le titre privé ne sont publiés. */
export function publicTicket(d: { id: number; marker: string }) {
  return {
    titre: `Demande DALIL n° ${d.id}`,
    corps: `${issueMarker(d.id, d.marker)}\nConsignes disponibles dans la file de développement DALIL pour les comptes autorisés.`,
  }
}

export async function createIssue(d: Attempt) {
  const { titre, corps } = publicTicket(d)
  const { status, data } = await gh<Issue>(`/repos/${githubRepo()}/issues`, { title: titre, body: corps, labels: [LABEL] })
  return {
    issue: data && matchesIssue(d, data) ? data : null,
    refused: [400, 401, 403, 404, 410, 422, 429].includes(status),
    status,
  }
}

/** En cas de retour perdu, lire les issues, y compris fermées. Ne jamais déduire d’une liste vide qu’un nouveau POST est sûr. */
export async function findIssue(d: Attempt): Promise<Issue | null> {
  const since = new Date(new Date(d.tentative).getTime() - 300_000).toISOString()
  const query = new URLSearchParams({ since, state: 'all', per_page: '100', sort: 'created', direction: 'asc' })
  for (let page = 1; page <= 3; page++) {
    const { data } = await gh<Issue[]>(`/repos/${githubRepo()}/issues?${query}&page=${page}`)
    if (!Array.isArray(data)) return null
    const issue = data.find((i) => matchesIssue(d, i))
    if (issue) return issue
    if (data.length < 100) break
  }
  return null
}

export const readyIssue = (i: Issue) => i.state === 'open' && i.labels?.some((l) => l.name === LABEL)

export async function commentIssue(n: number, body: string) {
  return gh(`/repos/${githubRepo()}/issues/${n}/comments`, { body })
}

export async function addLabel(n: number, label: string) {
  return gh(`/repos/${githubRepo()}/issues/${n}/labels`, { labels: [label] })
}

type Ref = { ref: string; sha?: string; repo?: { full_name: string } | null }
type Pull = { number: number; html_url: string; body: string | null; state: string; merged_at?: string | null; merge_commit_sha?: string | null; base: Ref; head: Ref }
type Linked = { id: number; issue: number }
export const pullURL = (n: number) => `https://github.com/${githubRepo()}/pull/${n}`

function matchesPull(d: Linked, pr: Pull): boolean {
  const lines = pr.body?.split(/\r?\n/).map((s) => s.trim())
  return Number.isSafeInteger(pr.number) && pr.number > 0 && pr.html_url === pullURL(pr.number) &&
    pr.base?.repo?.full_name === githubRepo() && pr.head?.repo?.full_name === githubRepo() &&
    pr.base.ref === 'preview' && pr.head.ref === devBranch(d.id) &&
    !!lines?.includes(`Demande DALIL n° ${d.id}`) && lines.includes(`Closes #${d.issue}`)
}

/** Aucune URL passée par un client n’est téléchargée. */
export async function verifiedPull(d: Linked, url?: string | null): Promise<Pull | null> {
  if (url != null) {
    const n = Number(url.split('/').at(-1))
    if (!Number.isSafeInteger(n) || n < 1 || url !== pullURL(n)) return null
    const { data } = await gh<Pull>(`/repos/${githubRepo()}/pulls/${n}`)
    return data && data.number === n && matchesPull(d, data) ? data : null
  }
  const head = `${githubRepo().split('/')[0]}:${devBranch(d.id)}`
  const query = new URLSearchParams({ head, base: 'preview', state: 'all', per_page: '100' })
  const { data } = await gh<Pull[]>(`/repos/${githubRepo()}/pulls?${query}`)
  if (!Array.isArray(data)) return null
  const matches = data.filter((p) => matchesPull(d, p) && (p.state === 'open' || p.merged_at))
  return matches.length === 1 ? matches[0] : null
}
