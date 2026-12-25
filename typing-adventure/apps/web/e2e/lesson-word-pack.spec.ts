import { expect, test, type Page } from '@playwright/test'
import { seedSettings, textToType } from './helpers/kr'

const SUMMARY = {
  id: 'pack-zoo',
  name: 'Zoo',
  level: 'easy',
  category: null,
  isDefault: false,
  wordCount: 3,
}

const PACK = { ...SUMMARY, words: ['zebra', 'koala', 'llama'] }

const shownWords = async (page: Page) => (await textToType(page)).trim().split(/\s+/)

const allFromPack = async (page: Page) =>
  (await shownWords(page)).every((w) => PACK.words.includes(w))

const noneFromPack = async (page: Page) =>
  (await shownWords(page)).every((w) => w !== '' && !PACK.words.includes(w))

const chooseMode = async (page: Page, name: RegExp) => {
  const mode = page.getByRole('radiogroup').first().getByRole('radio', { name })
  await mode.click()
  await expect(mode).toHaveAttribute('aria-checked', 'true')
}

test('AC-05 the word pack survives a visit to lesson mode', async ({ page }) => {
  await page.route('**/api/wordpacks?*', (route) =>
    route.fulfill({ json: { success: true, data: [SUMMARY] } }),
  )
  await page.route(`**/api/wordpacks/${PACK.id}`, (route) =>
    route.fulfill({ json: { success: true, data: PACK } }),
  )
  await seedSettings(page, { ageGroup: 'big', lang: 'vi' })
  await page.goto('/')
  await page.locator('.word-display .char').first().waitFor()
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.locator('.side-nav--open')).toBeVisible()

  const packField = page.locator('#nav-pack')
  await packField.selectOption(PACK.id)
  await expect.poll(() => allFromPack(page)).toBe(true)

  for (const back of [/Cổ điển/, /Đua tốc độ/]) {
    await chooseMode(page, /Bài học/)
    await expect(packField).toHaveCount(0)
    await expect.poll(() => noneFromPack(page)).toBe(true)

    await chooseMode(page, back)
    await expect(packField).toHaveValue(PACK.id)
    await expect.poll(() => allFromPack(page)).toBe(true)
  }
})
