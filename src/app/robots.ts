import type { MetadataRoute } from 'next'
import { ROBOTS_DISALLOW } from '@/modules/recherche'
import { SITE } from '@/platform/site'

// Preview et branches de test : jamais indexées (`VERCEL_ENV` est fixé au build). Page statique : aucune fonction ni base
// à chaque passage de robot (22 déc. 2026 : adresse la plus appelée du site, avec des coupures de connexion à la base).
export const dynamic = 'force-static'

// Robots d’outils SEO et aspirateurs : beaucoup de pages lues, aucun visiteur en retour (quota CPU Vercel dépassé le 2026-10-29).
// Offre gratuite Vercel (25 nov. 2026) : les robots d’entraînement des IA (lecture en masse, aucun visiteur) sont aussi exclus ;
// les robots de recherche et les lectures déclenchées par un utilisateur (ChatGPT, Claude, Perplexity) restent autorisés.
// 8 déc. 2026 (Rad) : Amzn-SearchBot (Alexa) exclu — 1er visiteur des fiches (58 600 lectures du 1er au 8 déc.), principal
// poste « ISR Writes » de la facture Vercel, aucun visiteur en retour pour un guide de l’Algérie.
const HEAVY = ['Bytespider', 'AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'PetalBot', 'DataForSeoBot', 'Amazonbot', 'BLEXBot', 'serpstatbot', 'GPTBot', 'ClaudeBot', 'CCBot', 'Google-Extended', 'Applebot-Extended', 'meta-externalagent', 'FacebookBot', 'cohere-ai', 'Diffbot', 'ImagesiftBot', 'Omgilibot', 'YouBot', 'Timpibot', 'SERankingBacklinksBot', 'SERankingBot', 'Amzn-SearchBot']

// Moteurs et assistants IA nommés. Un robot nommé ne lit que son propre groupe : mêmes exclusions que « * ».
const AI_AND_SEARCH = ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User']

/**
 * Avant le lancement officiel (16 déc. 2026, décision de Rad) : Google seul à plein régime, Bing ralenti, robots IA bloqués.
 * Mesure du 15–16 déc. : ~9 000 fiches construites par jour pour presque aucun visiteur (Bing 1 152, OpenAI 789 en 24 h).
 * Bing respecte `Crawl-delay` (pas Google). Au lancement (plan, point 29) : passer LAUNCHED à true.
 */
export const LAUNCHED = false
const BING_CRAWL_DELAY = 10

export default function robots(): MetadataRoute.Robots {
  if (process.env.VERCEL_ENV !== 'production') return { rules: { userAgent: '*', disallow: '/' } }
  return {
    rules: [
      { userAgent: LAUNCHED ? HEAVY : [...HEAVY, ...AI_AND_SEARCH], disallow: '/' },
      ...(LAUNCHED ? [{ userAgent: AI_AND_SEARCH, allow: '/', disallow: ROBOTS_DISALLOW }] : []),
      { userAgent: 'Bingbot', allow: '/', disallow: ROBOTS_DISALLOW, ...(LAUNCHED ? {} : { crawlDelay: BING_CRAWL_DELAY }) },
      { userAgent: '*', allow: '/', disallow: ROBOTS_DISALLOW },
    ],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  }
}
