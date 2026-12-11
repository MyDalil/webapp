import { expect, test } from '@playwright/test'
import { loginMember } from './comptes'

/**
 * Tableaux de bord particulier et pro (maquettes validées par Rad le 11 déc. 2026) : la coque remplace l’en-tête du
 * site, les pages s’ouvrent avec les vraies données du compte, les réglages s’enregistrent.
 * Une seule connexion (limite de 20 connexions par adresse en 15 min) : le mobile (375 px) est vérifié dans le même test.
 */
test.describe('Tableaux de bord', () => {
  test('particulier puis espace pro, ordinateur et mobile @ecriture', async ({ page }, info) => {
    test.skip(info.project.name !== 'ordinateur', 'Un seul passage : le mobile est vérifié en 375 px dans ce test.')
    await loginMember(page.request, 'tdb')
    await page.goto('/mon-compte')
    await expect(page.getByRole('heading', { name: 'Bonjour Membre.' })).toBeVisible()
    await expect(page.locator('#site-header')).toBeHidden()
    await expect(page.getByRole('heading', { name: 'En cours' })).toBeVisible()
    await expect(page.locator('.join-circle')).toHaveCount(0)

    await page.goto('/mon-compte/rendez-vous')
    await expect(page.getByRole('tab', { name: /À venir/ })).toBeVisible()
    await page.goto('/mon-compte/favoris')
    await expect(page.getByRole('heading', { name: 'Mes listes' })).toBeVisible()

    await page.goto('/mon-compte/parametres?ecran=proches')
    await page.getByRole('button', { name: 'Ajouter un proche' }).click()
    await page.locator('input[name="firstName"]').fill('Lina')
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(page.getByRole('button', { name: 'Retirer Lina' })).toBeVisible()

    await page.goto('/mon-compte/parametres?ecran=notifs')
    const sw = page.getByRole('switch', { name: 'Newsletter DALIL' })
    await expect(sw).toHaveAttribute('aria-checked', 'false')
    // 5 interrupteurs : « Rappels Santé » retiré de l’écran (11 déc. 2026), la valeur reste en base.
    await expect(page.getByRole('switch')).toHaveCount(5)
    await expect(page.getByRole('switch', { name: 'Rappels Santé' })).toHaveCount(0)
    const [res] = await Promise.all([page.waitForResponse((r) => r.url().endsWith('/api/compte/espace')), page.getByRole('switch', { name: 'Messages reçus' }).click()])
    expect(res.ok()).toBe(true)
    await page.reload()
    await expect(page.getByRole('switch', { name: 'Messages reçus' })).toHaveAttribute('aria-checked', 'false')

    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/mon-compte')
    await expect(page.locator('.db-mnav')).toBeVisible()
    await expect(page.locator('.db-rail')).toBeHidden()
    await page.setViewportSize({ width: 1440, height: 900 })

    await page.goto('/inscrire')
    await page.getByRole('button', { name: /Autre établissement/ }).click()
    await page.locator('select[name="wilaya"]').selectOption('16')
    await page.locator('select[name="sector"]').selectOption({ index: 1 })
    await page.locator('select[name="category"]').selectOption({ index: 1 })
    await page.getByRole('button', { name: 'Continuer' }).click()
    await page.locator('input[name="name"]').fill(`Établissement tableau ${Date.now()}`)
    await page.locator('input[name="city"]').fill('Alger')
    await page.getByRole('button', { name: 'Enregistrer en brouillon' }).click()
    await expect(page.locator('.auth-msg.ok')).toContainText('Fiche enregistrée en brouillon')

    await page.goto('/espace-pro')
    await expect(page.getByRole('heading', { name: 'À ne pas oublier' })).toBeVisible()
    await expect(page.getByText(/Fiche complète à \d+ %/)).toBeVisible()
    await page.goto('/espace-pro/fiche?section=photos')
    await expect(page.getByText('Résolution minimale')).toBeVisible()
    await page.goto('/espace-pro/statistiques')
    await expect(page.getByRole('heading', { name: 'Comment les clients vous contactent' })).toBeVisible()
  })
})
