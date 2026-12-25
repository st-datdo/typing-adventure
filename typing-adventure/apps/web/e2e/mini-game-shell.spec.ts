import { expect, test } from '@playwright/test'
import { seedSettings } from './helpers/kr'

const GAMES = ['balloon', 'picture', 'meteor', 'dictation'] as const

test.beforeEach(async ({ page }) => {
  await seedSettings(page, { ageGroup: 'kid', lang: 'vi', soundEnabled: true })
  await page.goto('/games')
})

test('AC-05 a letter without a balloon flashes wrong then clears', async ({ page }) => {
  await page.locator('.games-card--balloon').click()
  await page.locator('.games-intro .little-btn--go').click()
  await page.locator('.little-kb').waitFor()

  const wrongKeys = await page.evaluate(async () => {
    const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))
    const onScreen = Array.from(document.querySelectorAll('.games-balloon-item'), (el) =>
      (el.textContent ?? '').trim().toLowerCase(),
    )
    const key = Array.from('abcdefghijklmnopqrstuvwxyz').find((c) => !onScreen.includes(c))
    if (!key) throw new Error('No letter without a balloon')
    window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    await nextFrame()
    await nextFrame()
    const shown = Array.from(document.querySelectorAll('.little-key--wrong'), (el) =>
      (el.getAttribute('aria-label') ?? '').toLowerCase(),
    )
    return { key, shown }
  })

  expect(wrongKeys.shown).toEqual([wrongKeys.key])
  await expect(page.locator('.little-key--wrong')).toHaveCount(0, { timeout: 2000 })
})

for (const name of GAMES) {
  test(`AC-06 the back button in ${name} returns to the game list`, async ({ page }) => {
    await page.locator(`.games-card--${name}`).click()
    await expect(page.locator('.games-card')).toHaveCount(0)
    await page
      .locator('.little-top')
      .getByRole('button', { name: 'Chọn trò khác', exact: true })
      .click()
    await expect(page.locator('.games-card')).toHaveCount(GAMES.length)
  })
}
