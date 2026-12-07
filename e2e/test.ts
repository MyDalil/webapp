import { test as base } from '@playwright/test'

export * from '@playwright/test'

/**
 * Laissez-passer du robot de contrôle (7 déc. 2026).
 * La protection anti-robots de Vercel bloque un navigateur automatique. Avec `VERCEL_BYPASS`
 * (laissez-passer officiel Vercel, obtenu par `/api/controle` avec la preuve d’identité GitHub),
 * l’en-tête `x-vercel-protection-bypass` est ajouté aux seules requêtes vers le site testé :
 * jamais vers un site tiers (tuiles de carte, etc.).
 */
const bypass = process.env.VERCEL_BYPASS?.trim()
const header = 'x-vercel-protection-bypass'

export const test = base.extend<{ laissezPasser: void }>({
  laissezPasser: [
    async ({ context, baseURL }, provide) => {
      if (bypass && baseURL) {
        const origin = new URL(baseURL).origin
        await context.route(
          (url) => url.origin === origin,
          (route) => route.continue({ headers: { ...route.request().headers(), [header]: bypass } }),
        )
      }
      await provide()
    },
    { auto: true },
  ],
  request: async ({ playwright, baseURL }, provide) => {
    const request = await playwright.request.newContext({ baseURL, extraHTTPHeaders: bypass ? { [header]: bypass } : undefined })
    await provide(request)
    await request.dispose()
  },
})
