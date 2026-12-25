import { expect, test } from '@playwright/test'
import { startCustomText } from './helpers/hf'
import { seedSettings, textToType, typeText } from './helpers/kr'

test.beforeEach(async ({ page }) => {
  await seedSettings(page, { ageGroup: 'big', lang: 'vi', postureSeen: true })
  await page.goto('/')
  await page.locator('.word-display .char').first().waitFor()
})

test('AC-01 Vietnamese text keeps its letters without marks', async ({ page }) => {
  await startCustomText(page, 'Con mèo ngồi trên mái nhà')
  await expect.poll(() => textToType(page)).toBe('con meo ngoi tren mai nha')
})

test('AC-02 a sum can be typed to the end', async ({ page }) => {
  await startCustomText(page, '12+7=19')
  await expect.poll(() => textToType(page)).toBe('12+7=19')
  await typeText(page, '12+7=19')
  await expect(page.locator('.celebration-content')).toBeVisible()
})

test('AC-04 emoji only text cannot start but digits can', async ({ page }) => {
  await page.locator('.btn-custom-text').click()
  const start = page.getByRole('button', { name: 'Bắt đầu luyện' })
  await page.locator('.ta-textarea').fill('🐱🎉')
  await expect(start).toBeDisabled()
  await page.locator('.ta-textarea').fill('123')
  await expect(start).toBeEnabled()
  await start.click()
  await expect.poll(() => textToType(page)).toBe('123')
})

test('AC-05 the counter matches the text to type', async ({ page }) => {
  await page.locator('.btn-custom-text').click()
  await page.locator('.ta-textarea').fill('Mèo 🐱 con')
  await expect(page.locator('.ta-modal .ta-hint')).toHaveText('2 từ / 7 ký tự')
})
