import { expect, test } from '@playwright/test'
import { ensureAdmin } from './comptes'

/**
 * Recherche de l’en-tête de /admin (7 déc. 2026) : ⌘K/Ctrl+K donne la main à la barre ; un écran se trouve par sa
 * catégorie (« santé ») ; une fiche se trouve par son nom, brouillons compris ; Entrée ouvre le premier résultat.
 */
test.describe('Recherche de /admin', () => {
  test('écrans par catégorie et fiches par nom, au clavier @ecriture', async ({ page }, info) => {
    test.skip(info.project.name !== 'ordinateur', 'vue d’administration : une passe ordinateur suffit')
    await ensureAdmin(page.request)
    const name = `Recherche admin e2e ${Date.now()}`
    const created = await page.request.post('/api/places?draft=true', { data: { name, _status: 'draft' } })
    expect(created.ok(), 'création du brouillon').toBe(true)
    const id = ((await created.json()) as { doc: { id: number } }).doc.id

    await page.goto('/admin')
    const box = page.getByRole('combobox', { name: 'Rechercher un écran ou une fiche' })
    await expect(box).toBeVisible()
    await page.keyboard.press('Control+k')
    await expect(box).toBeFocused()

    await box.fill('sante')
    await expect(page.getByRole('option').first()).toContainText('Praticiens')

    await box.fill(name)
    const hit = page.getByRole('option').filter({ hasText: name })
    await expect(hit).toBeVisible()
    await hit.click()
    await expect(page).toHaveURL(new RegExp(`/admin/collections/places/${id}$`))
  })
})
