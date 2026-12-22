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
    // Mes listes complètes : créer, ajouter une fiche depuis la grille, ouvrir, renommer, retirer, supprimer.
    expect((await page.request.post('/api/favorites', { data: { itemType: 'listing', itemKey: 'fiche-e2e-listes', label: 'Fiche liste e2e' } })).ok()).toBe(true)
    await page.goto('/mon-compte/favoris')
    await expect(page.getByRole('heading', { name: 'Mes listes' })).toBeVisible()
    await page.getByRole('button', { name: 'Créer une liste' }).click()
    await page.getByRole('textbox', { name: 'Créer une liste' }).fill('Sortie e2e')
    await page.getByRole('button', { name: 'Créer une liste' }).click()
    await page.getByRole('combobox', { name: 'Ajouter Fiche liste e2e à une liste' }).selectOption({ label: 'Sortie e2e' })
    await page.getByRole('button', { name: 'Sortie e2e' }).click()
    await expect(page.locator('.db-fav', { hasText: 'Fiche liste e2e' })).toBeVisible()
    await page.getByRole('button', { name: 'Renommer' }).click()
    await page.getByRole('textbox', { name: 'Renommer' }).fill('Week-end e2e')
    await page.getByRole('button', { name: 'Renommer' }).click()
    await expect(page.getByRole('button', { name: 'Week-end e2e' })).toBeVisible()
    await page.reload()
    await page.getByRole('button', { name: 'Week-end e2e' }).click()
    await page.getByRole('button', { name: 'Retirer de cette liste' }).click()
    await expect(page.locator('.db-fav')).toHaveCount(0)
    page.once('dialog', (d) => d.accept())
    await page.getByRole('button', { name: 'Supprimer cette liste' }).click()
    await expect(page.getByRole('button', { name: 'Week-end e2e' })).toHaveCount(0)
    await expect(page.locator('.db-fav', { hasText: 'Fiche liste e2e' })).toBeVisible()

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

    // Anglais et arabe (11 déc. 2026) : libellés traduits, arabe de droite à gauche, dates dans la langue.
    await page.goto('/en/mon-compte')
    await expect(page.getByRole('heading', { name: 'Hello Membre.' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Appointments' }).first()).toBeVisible()
    await page.goto('/ar/mon-compte/parametres?ecran=notifs')
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { name: 'الإشعارات' })).toBeVisible()
    await expect(page.getByRole('switch')).toHaveCount(5)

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
    await page.goto('/ar/espace-pro/statistiques')
    await expect(page.getByRole('heading', { name: 'كيف يتواصل معك العملاء' })).toBeVisible()
    await page.goto('/en/espace-pro/activite')
    await expect(page.getByRole('heading', { name: 'Quick settings' })).toBeVisible()
  })
})
