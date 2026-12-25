import { expect, test } from '@playwright/test'
import { vi } from '@typing-adventure/i18n'

test('AC-06: /login explains that the Google email is already registered', async ({ page }) => {
  await page.goto('/login?error=GoogleEmailTaken')
  await expect(page.locator('.auth-error')).toHaveText(vi.authGoogleEmailTaken)
})

test('AC-06: /login ignores an unknown error code', async ({ page }) => {
  await page.goto('/login?error=StrangeCode123')
  await expect(page.locator('.auth-card')).toBeVisible()
  await expect(page.locator('.auth-error')).toHaveCount(0)
  await expect(page.getByText('StrangeCode123')).toHaveCount(0)
})
