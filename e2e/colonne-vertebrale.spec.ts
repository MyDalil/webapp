import { expect, test } from '@playwright/test'
import { ensureAdmin } from './comptes'

/**
 * Colonne vertébrale (5 déc. 2026) : barre de conversation de /admin (même orchestrateur que Telegram et MCP),
 * chiffres clés et conseils. Sans clé IA en CI : la barre répond « IA indisponible », sans jamais rien publier.
 */
test.describe('Barre de conversation de /admin', () => {
  test('refusée sans session de l’équipe', async ({ request }) => {
    expect((await request.get('/api/equipe/conversation')).status()).toBe(401)
    expect((await request.post('/api/equipe/conversation', { data: { message: 'bonjour' } })).status()).toBe(401)
  })

  test('tableau de bord : barre, chiffres clés et conseils pour l’équipe @ecriture', async ({ page }, info) => {
    test.skip(info.project.name !== 'ordinateur', 'vue d’administration : une passe ordinateur suffit')
    await ensureAdmin(page.request)
    await page.goto('/admin')
    await expect(page.getByRole('textbox', { name: 'Demander à DALIL' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Chiffres clés' })).toBeVisible()
    await expect(page.getByText('Fiches publiées')).toBeVisible()
    const r = await page.request.get('/api/equipe/conversation')
    expect(r.ok()).toBe(true)
    expect(Array.isArray(((await r.json()) as { echanges?: unknown[] }).echanges)).toBe(true)
  })
})
