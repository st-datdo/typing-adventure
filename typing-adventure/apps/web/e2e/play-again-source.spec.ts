import { expect, test } from '@playwright/test'
import { startCustomText } from './helpers/hf'
import { seedSettings, textToType, typeText } from './helpers/kr'

const TEXT = 'con meo'

test.beforeEach(async ({ page }) => {
  await seedSettings(page, { ageGroup: 'big', lang: 'vi', postureSeen: true })
  await page.goto('/')
  await page.locator('.word-display .char').first().waitFor()
  await startCustomText(page, TEXT)
  await expect.poll(() => textToType(page)).toBe(TEXT)
})

test('AC-01 play again keeps the custom text', async ({ page }) => {
  for (let i = 0; i < 2; i++) {
    await typeText(page, TEXT)
    await expect(page.locator('.celebration-content')).toBeVisible()
    await page.locator('.celebration-actions .ui-btn--go').click()
    await expect(page.locator('.celebration-content')).toHaveCount(0)
    await expect(page.locator('.word-display .char').first()).toHaveClass(/char--active/)
    expect(await textToType(page)).toBe(TEXT)
  }
})

test('AC-01 restarting halfway keeps the custom text', async ({ page }) => {
  await typeText(page, 'con')
  await expect(page.locator('.word-display .char').first()).not.toHaveClass(/char--active/)
  await page.getByRole('button', { name: 'Chơi lại từ đầu' }).click()
  await expect(page.locator('.word-display .char').first()).toHaveClass(/char--active/)
  expect(await textToType(page)).toBe(TEXT)
})

test('AC-07 the Classic card goes back to random words', async ({ page }) => {
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.locator('.side-nav--open')).toBeVisible()
  await page
    .getByRole('radiogroup')
    .first()
    .getByRole('radio', { name: /Cổ điển/ })
    .click()
  await expect.poll(() => textToType(page)).not.toBe(TEXT)
})
