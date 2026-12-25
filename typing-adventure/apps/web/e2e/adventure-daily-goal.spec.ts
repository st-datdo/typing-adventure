import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { seedSettings, textToType, typeText } from './helpers/kr'

const GOAL_MS = 5 * 60_000
const KEY_DELAY = 60

async function seedDailyGoal(page: Page, activeMs: number) {
  await page.addInitScript((ms) => {
    if (sessionStorage.getItem('__goal_seeded') === '1') return
    sessionStorage.setItem('__goal_seeded', '1')
    const progress = {
      date: new Date().toLocaleDateString('en-CA'),
      activeMs: ms,
      lastKeyAt: null,
      goalStreak: 0,
      lastGoalDate: null,
    }
    localStorage.setItem(
      'typingAdventure_dailyGoal',
      JSON.stringify({ state: { progress }, version: 0 }),
    )
  }, activeMs)
}

async function openFirstStage(page: Page) {
  await page.goto('/adventure')
  await page.locator('.adv-stage').first().click()
  await expect(page.locator('.adv-hidden-input')).toBeFocused()
}

test.describe('Adventure map and the daily goal', () => {
  test.beforeEach(async ({ page }) => {
    await seedSettings(page, {
      ageGroup: 'big',
      lang: 'vi',
      postureSeen: true,
      lockGamesUntilGoal: true,
      dailyGoalMinutes: 5,
    })
  })

  test('AC-04 reaching the goal on the map unlocks the modes and mini games', async ({ page }) => {
    await seedDailyGoal(page, GOAL_MS - 1_000)
    await page.goto('/games')
    await expect(page.locator('.games-locked')).toBeVisible()
    await expect(page.locator('.games-card')).toHaveCount(0)

    await openFirstStage(page)
    await typeText(page, await textToType(page), KEY_DELAY)
    await expect(page.locator('.adv-result')).toBeVisible()

    await page.locator('.ui-topbar button').first().click()
    await page.locator('.ui-topbar a[href="/"]').click()
    await page.locator('.word-display .char').first().waitFor()
    await page.getByRole('button', { name: 'Menu' }).click()
    await expect(page.locator('.side-nav--open')).toBeVisible()
    const modes = page.getByRole('radiogroup').first()
    await expect(modes.getByRole('radio', { name: /Đua tốc độ/ })).toBeVisible()
    await expect(modes.getByRole('radio', { name: /Thử thách/ })).toBeVisible()

    await page.goto('/games')
    await expect(page.locator('.games-card').first()).toBeVisible()
    await expect(page.locator('.games-locked')).toHaveCount(0)
  })

  test('AC-06 a stage still finishes, saves its stars and can be replayed', async ({ page }) => {
    await openFirstStage(page)
    await typeText(page, await textToType(page), KEY_DELAY)
    await expect(page.locator('.adv-result')).toBeVisible()
    await expect(page.locator('.adv-result-stats')).toHaveText(/\d+ từ\/phút · Chính xác 100%/)

    const stars = await page.evaluate(() => {
      const raw = localStorage.getItem('typingAdventure_campaign')
      return raw ? JSON.parse(raw).state.stars['beach-1'] : 0
    })
    expect(stars).toBeGreaterThanOrEqual(1)

    await page.locator('.adv-result-actions button').first().click()
    await expect(page.locator('.adv-hidden-input')).toBeFocused()
    await expect(page.locator('.char--correct')).toHaveCount(0)
    await typeText(page, (await textToType(page))[0])
    await expect(page.locator('.char--correct')).toHaveCount(1)
  })
})
