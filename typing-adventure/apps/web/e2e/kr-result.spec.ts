import { expect, test, type Page } from '@playwright/test'
import { seedSettings, textToType, typeText } from './helpers/kr'

const finishGame = async (page: Page) => {
  await page.locator('.word-display .char').first().waitFor()
  await typeText(page, await textToType(page))
  await expect(page.locator('.celebration-content')).toBeVisible()
}

const RECORDS_KEY = 'typingAdventure_records'

const seedRecords = async (page: Page, best: number) => {
  await page.addInitScript(
    ([key, wpm]) => {
      const records = {
        bestWpm: { easy: wpm, medium: wpm, hard: wpm },
        bestAccuracy: { easy: 0, medium: 0, hard: 0 },
        bestScore: { easy: 0, medium: 0, hard: 0 },
        totalGames: 0,
        totalWords: 0,
        dayStreak: 0,
        lastPlayDate: null,
      }
      localStorage.setItem(
        key,
        JSON.stringify({ state: { records, history: [], unlockedAchievements: [] }, version: 0 }),
      )
    },
    [RECORDS_KEY, best] as const,
  )
}

const waitForSavedGame = async (page: Page) => {
  await expect
    .poll(() =>
      page.evaluate((key) => {
        const raw = localStorage.getItem(key)
        return raw ? JSON.parse(raw).state.records.totalGames : null
      }, RECORDS_KEY),
    )
    .toBe(1)
}

test.describe('KR result screen', () => {
  test('KR-10 modal focuses the dialog and confetti clears before 2600ms', async ({ page }) => {
    await seedSettings(page, { ageGroup: 'kid', lang: 'vi' })
    await page.goto('/')
    await finishGame(page)
    expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).toBe('dialog')
    await expect(page.locator('.confetti-piece').first()).toBeAttached()
    await page.waitForTimeout(2600)
    await expect(page.locator('.confetti-piece')).toHaveCount(0)
  })

  test('KR-10 E12 confetti is removed when the tab is hidden', async ({ page }) => {
    await seedSettings(page, { ageGroup: 'kid', lang: 'vi' })
    await page.goto('/')
    await finishGame(page)
    await expect(page.locator('.confetti-piece').first()).toBeAttached()
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'hidden',
      })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect(page.locator('.confetti-piece')).toHaveCount(0)
  })

  test('KR-10 play again starts a new round', async ({ page }) => {
    await seedSettings(page, { ageGroup: 'kid', lang: 'vi' })
    await page.goto('/')
    await finishGame(page)
    await page.locator('.celebration-actions .ui-btn--go').click()
    await expect(page.locator('.celebration-content')).toHaveCount(0)
    await expect(page.locator('.char--correct')).toHaveCount(0)
  })

  test('KR-20 modal scrolls vertically at 375x667', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await seedSettings(page, { ageGroup: 'big', lang: 'vi' })
    await page.goto('/')
    await finishGame(page)
    const box = await page.locator('.celebration-content').evaluate((el) => {
      const s = getComputedStyle(el)
      return { h: el.getBoundingClientRect().height, overflowY: s.overflowY }
    })
    expect(box.h).toBeLessThanOrEqual(667)
    expect(['auto', 'scroll']).toContain(box.overflowY)
  })

  test('AC-05 first game keeps the new-record line after the record is saved', async ({ page }) => {
    await seedSettings(page, { ageGroup: 'big', lang: 'vi' })
    await seedRecords(page, 0)
    await page.goto('/')
    await finishGame(page)
    await waitForSavedGame(page)
    await expect(page.locator('.new-record')).toBeVisible()
  })

  test('AC-06 a much higher old record shows no new-record line', async ({ page }) => {
    await seedSettings(page, { ageGroup: 'big', lang: 'vi' })
    await seedRecords(page, 99999)
    await page.goto('/')
    await finishGame(page)
    await waitForSavedGame(page)
    await expect(page.locator('.new-record')).toHaveCount(0)
  })
})
