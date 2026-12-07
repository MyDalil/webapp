import { applySigned, webLinks } from '@/modules/communication'
import { principalFromUser } from '@/platform/actions/context'
import { esc } from '@/platform/mail'
import { payload } from '@/platform/http'
import { readOperation } from '@/platform/confirmations'
import { confirmRef, readCallback, readConfirmRef, signCallback } from '@/platform/telegram/callback'
import { actionsFor, newActionId, runAction } from '@/registry'

/**
 * Lien de confirmation signé (4 déc. 2026) — la « fin » d’un travail depuis n’importe quel client : Telegram, WhatsApp,
 * Claude, ChatGPT, Gemini, /admin. L’IA prépare ; l’humain confirme ici. Exige un compte patron ou admin connecté à
 * /admin (session Payload), puis un clic « Confirmer » (POST, même origine). Même exécution que les boutons
 * (`applySigned`) : usage unique, 7 jours, refus si la fiche a changé, action du registre avec `confirmed`.
 * GET ?d=<donnée signée> : page de confirmation. GET ?signalement=<id>&geste=publier|envoyer : gestes de /admin.
 */
export const dynamic = 'force-dynamic'

type UserDoc = { id: number; collection?: string; name?: string | null; role?: string | null }

const page = (title: string, body: string, status = 200) =>
  new Response(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} — DALIL</title>` +
      '<style>body{font:16px/1.5 system-ui,sans-serif;max-width:560px;margin:48px auto;padding:0 20px;color:#1d1d1f}h1{font-size:20px}pre{white-space:pre-wrap;background:#f5f5f7;padding:12px;border-radius:8px;font:14px/1.45 system-ui,sans-serif}button{font:inherit;padding:10px 18px;border-radius:8px;border:0;background:#0b6b4f;color:#fff;cursor:pointer}a{color:#0b6b4f}</style>' +
      `</head><body><h1>${esc(title)}</h1>${body}<p><a href="/admin">Retour à /admin</a></p></body></html>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } },
  )

async function session(req: Request): Promise<{ user: UserDoc | null }> {
  const p = await payload()
  const r = await p.auth({ headers: req.headers }).catch(() => ({ user: null }))
  const u = r.user as UserDoc | null
  return { user: u && u.collection === 'users' ? u : null }
}

const publisher = (u: UserDoc | null) => Boolean(u && (u.role === 'patron' || u.role === 'admin'))

function loginPage(req: Request) {
  const url = new URL(req.url)
  const back = `${url.pathname}${url.search}`
  return page('Connexion requise', `<p>Connectez-vous à /admin avec un compte patron ou admin, puis rouvrez ce lien.</p><p><a href="/admin/login?redirect=${encodeURIComponent(back)}">Se connecter</a></p>`, 401)
}

/** Libellé lisible d’une donnée signée. */
async function describe(op: string, ref: string): Promise<string> {
  if (op === 'p' || op === 'r') {
    const m = /^([a-z]+)-(\d+)$/.exec(ref)
    let name = ''
    if (m) {
      const d = (await (await payload()).findByID({ collection: m[1] as never, id: Number(m[2]), depth: 0, draft: true, overrideAccess: true }).catch(() => null)) as { name?: string; title?: string } | null
      name = d?.name ?? d?.title ?? ''
    }
    return `${op === 'p' ? 'Publier' : 'Rejeter'} ${ref}${name ? ` — ${name}` : ''}`
  }
  if (op === 'x') {
    const c = readConfirmRef(ref)
    if (c?.name === 'executer_operation') {
      const o = await readOperation(await payload(), Number(c.input.id))
      return o ? `${o.titre} (opération n° ${o.id}${o.statut === 'a_confirmer' ? '' : `, déjà ${o.statut}`})` : `Opération n° ${String(c.input.id)} introuvable`
    }
    const title = actionsFor({ kind: 'staff', userId: 0, role: 'admin', name: '' }).find((a) => a.name === c?.name)?.title ?? c?.name ?? 'Action'
    return `${title} (${ref})`
  }
  if (op === 't') return `Publier sur le canal Telegram (#${ref})`
  return ref
}

export async function GET(req: Request) {
  const { user } = await session(req)
  if (!user) return loginPage(req)
  if (!publisher(user)) return page('Accès refusé', '<p>Confirmation réservée aux comptes patron et admin.</p>', 403)
  const url = new URL(req.url)
  let d = url.searchParams.get('d') ?? ''
  const sid = Number(url.searchParams.get('signalement'))
  if (!d && Number.isInteger(sid) && sid > 0) {
    // Gestes de /admin › Signalements : la donnée signée est fabriquée ici, pour le compte connecté.
    const s = (await (await payload()).findByID({ collection: 'signalements' as never, id: sid, depth: 0, overrideAccess: true }).catch(() => null)) as { place?: number | { id: number } } | null
    if (!s) return page('Introuvable', '<p>Signalement introuvable.</p>', 404)
    const placeId = typeof s.place === 'object' && s.place ? s.place.id : s.place
    const geste = url.searchParams.get('geste')
    const ref = geste === 'envoyer' ? confirmRef('envoyer_reponse_signalement', { id: sid }) : placeId ? `places-${placeId}` : null
    d = (ref && signCallback(geste === 'envoyer' ? 'x' : 'p', ref)) || ''
    if (!d) return page('Indisponible', '<p>Liens désactivés : REMOTE_SIGNING_SECRET manquant.</p>', 503)
  }
  const cb = readCallback(d)
  if (!cb.ok) return page(cb.reason === 'expire' ? 'Lien expiré' : 'Lien invalide', '<p>Demandez un nouveau lien (Telegram, IA ou /admin).</p>', 400)
  const what = await describe(cb.op, cb.ref)
  return page('Confirmer', `<p>${esc(what)}</p><form method="post"><input type="hidden" name="d" value="${esc(d)}"><button type="submit">Confirmer</button></form><p>Usage unique. Rien n’est fait sans ce clic.</p>`)
}

export async function POST(req: Request) {
  // Même origine seulement : un autre site ne peut pas déclencher la confirmation avec la session de l’équipe.
  const origin = req.headers.get('origin')
  if (origin && origin !== new URL(req.url).origin) return page('Accès refusé', '<p>Origine refusée.</p>', 403)
  const { user } = await session(req)
  if (!user) return loginPage(req)
  if (!publisher(user)) return page('Accès refusé', '<p>Confirmation réservée aux comptes patron et admin.</p>', 403)
  const form = await req.formData().catch(() => null)
  const cb = readCallback(String(form?.get('d') ?? ''))
  if (!cb.ok) return page(cb.reason === 'expire' ? 'Lien expiré' : 'Lien invalide', '<p>Demandez un nouveau lien.</p>', 400)
  const principal = principalFromUser({ ...user, collection: 'users' })
  if (principal.kind !== 'staff') return page('Accès refusé', '<p>Compte non reconnu.</p>', 403)
  const res = await applySigned(await payload(), cb, principal, { id: user.id, name: user.name, role: user.role }, { actionsFor, runAction, newActionId }, 'admin')
  // Barre de conversation de /admin : clic sur place, réponse en JSON (même origine, même contrôle, même usage unique).
  if ((req.headers.get('accept') ?? '').includes('application/json'))
    return Response.json({ ok: res.ok, text: res.text, suites: (res.followUps ?? []).map((f) => ({ text: f.text, links: webLinks(f.buttons) })) }, { status: res.ok ? 200 : 409, headers: { 'cache-control': 'no-store' } })
  const follow = (res.followUps ?? [])
    .map((f) => {
      const data = f.buttons?.[0]?.[0]?.data
      return `<pre>${esc(f.text)}</pre>${data ? `<p><a href="/api/confirmer?d=${encodeURIComponent(data)}">${esc(f.buttons![0][0].text)}</a></p>` : ''}`
    })
    .join('')
  return page(res.ok ? 'Fait' : 'Non effectué', `<pre>${esc(res.text)}</pre>${follow}`, res.ok ? 200 : 409)
}

