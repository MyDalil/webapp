/** Composition d’une newsletter et de son résumé Telegram (pures, testées). Textes repris des fiches, rien n’est inventé. */
import { esc, paragraphs } from '@/platform/mail'

export type DigestPlace = { name: string; city?: string | null; category?: string | null; intro?: string | null; slug?: string | null; image?: string | null; itineraire?: string | null }

/**
 * Carte de fiche dans le texte d’une newsletter : une ligne `[[carte|photo|titre|sous-titre|texte|lien|itinéraire]]`.
 * Elle reste lisible et modifiable dans /admin (supprimer la ligne retire la carte) ; l’email la rend en carte avec photo.
 */
const CARD = /^\[\[carte\|([^\]]*)\]\]$/
const clean = (v?: string | null) => (v ?? '').replace(/[|\]\[\n]/g, ' ').trim()
export const cardLine = (c: { image?: string | null; titre: string; sousTitre?: string | null; texte?: string | null; url: string; itineraire?: string | null }) =>
  `[[carte|${[c.image, c.titre, c.sousTitre, c.texte, c.url, c.itineraire].map(clean).join('|')}]]`

const https = (u: string) => (/^https:\/\/[^\s"'<>]+$/.test(u) ? u : '')
const link = (href: string, label: string) => `<a href="${esc(href)}" style="color:#006b3c;font-weight:700;text-decoration:none">${label}</a>`

/** Texte de la newsletter → HTML de l’email : paragraphes échappés et cartes avec photo (liens https seulement). */
export function renderBody(body: string): string {
  return body
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const m = block.match(CARD)
      if (!m) return paragraphs(block)
      const [image, titre, sous, texte, url, itin] = m[1].split('|').map((x) => x.trim())
      const img = https(image ?? '')
      const go = https(url ?? '')
      const route = https(itin ?? '')
      return `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin:0 0 20px;border:1px solid #dce3de;border-radius:12px;overflow:hidden"><tr><td>${
        img ? `<img src="${esc(img)}" alt="${esc(titre)}" width="496" style="display:block;width:100%;max-width:496px;height:auto;border:0">` : ''
      }</td></tr><tr><td style="padding:14px 16px"><div style="font-weight:700;font-size:16px;color:#13201a">${esc(titre)}</div>${
        sous ? `<div style="font-size:13px;color:#6b7770;padding-top:2px">${esc(sous)}</div>` : ''
      }${texte ? `<div style="font-size:14px;line-height:1.5;padding-top:8px">${esc(texte)}</div>` : ''}<div style="padding-top:10px;font-size:14px">${[go && link(go, 'Voir la fiche'), route && link(route, 'Itinéraire')].filter(Boolean).join(' &nbsp;·&nbsp; ')}</div></td></tr></table>`
    })
    .join('')
}

/** Texte brut (canal Telegram) : une carte devient « titre — sous-titre » puis son lien. */
export const plainBody = (body: string) =>
  body.replace(/^\[\[carte\|([^\]]*)\]\]$/gm, (_, inner: string) => {
    const [, titre, sous, , url] = inner.split('|').map((x) => x.trim())
    return [[titre, sous].filter(Boolean).join(' — '), url].filter(Boolean).join('\n')
  })

const firstSentence = (t?: string | null) => {
  const s = (t ?? '').replace(/\s+/g, ' ').trim()
  if (!s) return ''
  const m = s.match(/^.{20,220}?[.!?](\s|$)/)
  return (m ? m[0] : s.slice(0, 220)).trim()
}

export function composeDigest(places: DigestPlace[], o: { wilaya?: string; rubrique?: string; site: string; subject?: string; titre?: string; intro?: string }) {
  const scope = [o.rubrique, o.wilaya ? `à ${o.wilaya}` : ''].filter(Boolean).join(' ')
  const title = o.titre?.trim() || `Nouvelles adresses sur DALIL${scope ? ` — ${scope}` : ''}`
  const lines = places.map((p) => {
    const url = p.slug ? `${o.site}/adresses/${p.slug}` : ''
    if (url) return cardLine({ image: p.image, titre: p.name, sousTitre: [p.category, p.city].filter(Boolean).join(', '), texte: firstSentence(p.intro), url, itineraire: p.itineraire })
    const head = [p.name, [p.category, p.city].filter(Boolean).join(', ')].filter(Boolean).join(' — ')
    return [head, firstSentence(p.intro)].filter(Boolean).join('\n')
  })
  return {
    subject: (o.subject?.trim() || title).slice(0, 150),
    title,
    body: [o.intro?.trim() || `${places.length} adresse${places.length > 1 ? 's' : ''} publiée${places.length > 1 ? 's' : ''} ou mise${places.length > 1 ? 's' : ''} à jour récemment.`, ...lines].join('\n\n'),
    ctaLabel: 'Voir l’annuaire',
    ctaUrl: '/annuaire',
  }
}

export function telegramSummary(c: { title: string; body: string; ctaUrl?: string | null }, site: string) {
  const text = `${c.title}\n\n${plainBody(c.body)}`.slice(0, 3900)
  const url = c.ctaUrl ? (c.ctaUrl.startsWith('/') ? `${site}${c.ctaUrl}` : c.ctaUrl) : `${site}/annuaire`
  return { title: `Newsletter — ${c.title}`, text, buttons: [{ label: 'Voir sur DALIL', url }] }
}
