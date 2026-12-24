import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { MinimalTemplate } from '@payloadcms/next/templates'
import { payload } from '@/platform/http'
import { checkAuthorize, consentHash, issueConsent, staffPrincipal, type UserRecord } from '@/platform/oauth/core'
import { oauthConfig } from '@/platform/oauth/server'
import { choices } from '@/platform/oauth/scopes'

export const metadata: Metadata = { title: 'Autoriser une application — DALIL', robots: { index: false, follow: false } }

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const ROLE = { patron: 'patron', admin: 'administrateur', editor: 'rédacteur' } as const

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <MinimalTemplate>
      <h1 style={{ marginBottom: 'var(--base)' }}>{title}</h1>
      {children}
    </MinimalTemplate>
  )
}

/**
 * Consentement OAuth : relier ChatGPT ou claude.ai au serveur MCP admin de DALIL.
 * Réservé aux comptes équipe connectés à /admin (patron, admin, editor) ; style de l’admin Payload.
 */
export default async function AuthorizePage({ searchParams }: Props) {
  const sp = await searchParams
  const params: Record<string, string> = {}
  for (const [k, v] of Object.entries(sp)) if (typeof v === 'string') params[k] = v
  const cfg = oauthConfig()
  if (!cfg) return <Box title="Connexion indisponible"><p>OAuth n’est pas configuré sur ce serveur.</p></Box>
  const check = checkAuthorize(cfg, params)
  if (!check.ok && 'page' in check) return <Box title="Demande refusée"><p>{check.page}</p></Box>
  if (!check.ok) redirect(check.redirect)

  const p = await payload()
  const { user } = await p.auth({ headers: await headers() })
  if (!user || (user as { collection?: string }).collection !== 'users')
    redirect(`/admin/login?redirect=${encodeURIComponent(`/oauth/autoriser?${new URLSearchParams(params).toString()}`)}`)
  const me = staffPrincipal(user as unknown as UserRecord)
  if (!me)
    return (
      <Box title="Accès refusé">
        <p>Votre compte n’a pas le droit de relier une application à l’administration de DALIL (rôles patron, administrateur ou rédacteur).</p>
      </Box>
    )

  const consent = issueConsent(cfg, me.userId, consentHash(check))
  const target = new URL(check.redirectUri)
  const options = choices(me.role, check.scope)
  if (!options.length) return <Box title="Accès refusé"><p>Les droits demandés ne sont pas disponibles pour votre rôle.</p></Box>
  return (
    <Box title="Autoriser l’accès à DALIL">
      <p style={{ overflowWrap: 'anywhere' }}>
        <strong>{check.client.name}</strong> demande à utiliser le compte de {me.name} ({ROLE[me.role]}). Le nom de l’application est déclaré par son éditeur.
      </p>
      <ul style={{ margin: 'var(--base) 0', paddingInlineStart: 'calc(var(--base) * 1.2)' }}>
        <li style={{ overflowWrap: 'anywhere' }}>Retour vers {target.host}</li>
        <li>Accès valable une heure, renouvelable pendant 30 jours après chaque renouvellement.</li>
      </ul>
      <p>Autorisez uniquement une connexion que vous venez de lancer vous-même. Vous pourrez la couper dans l’administration ou sur Telegram.</p>
      <form method="post" action="/api/oauth/autoriser" style={{ display: 'flex', flexWrap: 'wrap', gap: 'calc(var(--base) / 2)', marginTop: 'var(--base)' }}>
        <input type="hidden" name="client_id" value={check.clientId} />
        <input type="hidden" name="redirect_uri" value={check.redirectUri} />
        <input type="hidden" name="code_challenge" value={check.challenge} />
        {check.state !== undefined && <input type="hidden" name="state" value={check.state} />}
        <input type="hidden" name="consent" value={consent} />
        <input type="hidden" name="scope" value={check.scope} />
        <fieldset style={{ width: '100%', minWidth: 0, border: 0, padding: 0, margin: 0 }}>
          <legend style={{ fontWeight: 600, marginBottom: 8 }}>Que peut faire cette application ?</legend>
          {options.map(({ scope, label, detail }) => (
            <label key={scope} style={{ display: 'flex', alignItems: 'flex-start', cursor: 'pointer', minHeight: 44, gap: 12, marginBottom: 8, padding: 12, border: '1px solid var(--theme-elevation-200)', borderRadius: 6 }}>
              <input type="radio" name="profile" value={scope} required defaultChecked={scope === 'mcp:read'} style={{ marginTop: 3, flexShrink: 0 }} />
              <span><strong>{label}</strong><br />{detail}</span>
            </label>
          ))}
        </fieldset>
        <button type="submit" name="decision" value="allow" className="btn btn--style-primary btn--size-medium btn--withoutPopup">
          <span className="btn__content"><span className="btn__label">Autoriser</span></span>
        </button>
        <button type="submit" name="decision" value="deny" formNoValidate className="btn btn--style-secondary btn--size-medium btn--withoutPopup">
          <span className="btn__content"><span className="btn__label">Refuser</span></span>
        </button>
      </form>
    </Box>
  )
}
