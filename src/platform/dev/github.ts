import 'server-only'

/**
 * Accès minimal à l’API REST de GitHub pour les demandes de développement (issues étiquetées `a-coder`).
 * Jeton : DALIL_GITHUB_TOKEN (jeton à portée fine, droits « Issues : lecture et écriture » et « Pull requests :
 * lecture » sur le seul dépôt). Dépôt : DALIL_GITHUB_REPO (défaut MyDalil/webapp).
 */
export const LABEL = 'a-coder'
export const LABEL_EN_COURS = 'en-cours'
const API = 'https://api.github.com'

export const githubRepo = (env: Record<string, string | undefined> = process.env) => env.DALIL_GITHUB_REPO?.trim() || 'MyDalil/webapp'
export const githubConfigured = (env: Record<string, string | undefined> = process.env) => Boolean(env.DALIL_GITHUB_TOKEN?.trim())

async function gh<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T | null> {
  const token = process.env.DALIL_GITHUB_TOKEN?.trim()
  if (!token) return null
  try {
    const r = await fetch(`${API}${path}`, {
      method: init.method ?? 'GET',
      signal: AbortSignal.timeout(15_000),
      headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}`, 'x-github-api-version': '2022-11-28', ...(init.body ? { 'content-type': 'application/json' } : {}) },
      body: init.body ? JSON.stringify(init.body) : undefined,
    })
    if (!r.ok) {
      console.error(`[github] ${init.method ?? 'GET'} ${path} : HTTP ${r.status}`)
      return null
    }
    return (await r.json()) as T
  } catch (e) {
    console.error(`[github] ${path} : ${(e as Error).name}`)
    return null
  }
}

/** Corps de l’issue : consignes communes à tout outil qui code (Claude Code, Codex, IA locale). */
export function issueBody(d: { id: number; description: string; criteres?: string | null; demandeePar?: string | null }): string {
  return [
    `Demande DALIL n° ${d.id}${d.demandeePar ? ` — demandée par ${d.demandeePar}` : ''}, lancée après validation de Rad ou Saïd.`,
    '',
    '## Besoin',
    d.description,
    ...(d.criteres ? ['', '## Critères d’acceptation', d.criteres] : []),
    '',
    '## Règles',
    '- Lire `AGENTS.md` (racine) et celui du module concerné avant de coder.',
    '- Une branche dédiée depuis `preview`, un seul push, une pull request vers `preview`. Jamais `main`.',
    `- Mettre l’étiquette « ${LABEL_EN_COURS} » en prenant la demande ; écrire « Demande DALIL n° ${d.id} » et « Closes #<cette issue> » dans la pull request.`,
    '- Pas de design inventé ; tests ciblés seulement ; mettre à jour `docs/agent-handoff.md`.',
  ].join('\n')
}

export async function createIssue(title: string, body: string): Promise<{ number: number; html_url: string } | null> {
  return gh(`/repos/${githubRepo()}/issues`, { method: 'POST', body: { title, body, labels: [LABEL] } })
}

export async function commentIssue(n: number, body: string) {
  return gh(`/repos/${githubRepo()}/issues/${n}/comments`, { method: 'POST', body: { body } })
}

export async function addLabel(n: number, label: string) {
  return gh(`/repos/${githubRepo()}/issues/${n}/labels`, { method: 'POST', body: { labels: [label] } })
}

/** État GitHub d’une demande : issue fermée, étiquette « en-cours », pull request qui la cite. */
export async function issueState(n: number): Promise<{ fermee: boolean; enCours: boolean; pr: string | null } | null> {
  const issue = await gh<{ state: string; labels: { name: string }[] }>(`/repos/${githubRepo()}/issues/${n}`)
  if (!issue) return null
  const q = encodeURIComponent(`repo:${githubRepo()} is:pr "#${n}" in:body`)
  const prs = await gh<{ items: { html_url: string }[] }>(`/search/issues?q=${q}&per_page=1`)
  return { fermee: issue.state === 'closed', enCours: issue.labels.some((l) => l.name === LABEL_EN_COURS), pr: prs?.items?.[0]?.html_url ?? null }
}
