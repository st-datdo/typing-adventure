import { expect, test, type Page, type Route } from '@playwright/test'
import { seedSettings, textToType } from './helpers/kr'

const ZERO = { easy: 0, medium: 0, hard: 0 }
const RECORDS_KEY = 'typingAdventure_records'
const TOP_ROW = /^[qwertyuiop\s]+$/

const json = (route: Route, data: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })

async function mockApi(page: Page, minAccuracy: number) {
  const saves: { gameMode: string; accuracy: number }[] = []
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const key = `${route.request().method()} ${new URL(route.request().url()).pathname}`
      if (key === 'GET /api/auth/session') {
        return json(route, {
          user: { id: 'u1', name: 'Bin', email: 'bin@x.io' },
          expires: '2099-01-01T00:00:00.000Z',
        })
      }
      if (key === 'GET /api/users/me/accuracy-goal') {
        return json(route, { success: true, data: { minAccuracy } })
      }
      if (key === 'GET /api/sessions/stats') {
        return json(route, {
          success: true,
          data: {
            bestWpm: ZERO,
            bestAccuracy: ZERO,
            bestScore: ZERO,
            totalGames: 0,
            totalWords: 0,
            dayStreak: 0,
            maxDayStreak: 0,
            lastPlayDate: null,
          },
        })
      }
      if (key === 'GET /api/sessions') return json(route, { success: true, data: [] })
      if (key === 'POST /api/sessions') {
        saves.push(route.request().postDataJSON())
        return json(route, { success: true, data: { session: {}, records: {} } })
      }
      return json(route, { success: false, error: 'not mocked' }, 503)
    },
  )
  return saves
}

async function openTopRowLesson(page: Page) {
  await seedSettings(page, {
    ageGroup: 'big',
    lang: 'vi',
    soundEnabled: false,
    postureSeen: true,
    wordCount: 3,
  })
  const loaded = page.waitForResponse((res) => res.url().includes('/api/sessions/stats'))
  await page.goto('/')
  await loaded
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('radio', { name: 'Bài học' }).click()
  await page.getByRole('radio', { name: /Top Row/ }).click()
  await page.locator('.side-nav-head .ui-chip').click()
  await page.locator('.lesson-intro').waitFor()
}

async function startLesson(page: Page) {
  await page.locator('.intro-start').click()
  await page.locator('.lesson-intro').waitFor({ state: 'detached' })
}

async function playWithMistakes(page: Page) {
  const text = await textToType(page)
  await page.locator('.hidden-input').focus()
  for (const ch of text) {
    await page.keyboard.type('1', { delay: 5 })
    if (/\s/.test(ch)) await page.keyboard.press('Space', { delay: 5 })
    else await page.keyboard.type(ch, { delay: 5 })
  }
  await expect(page.locator('.celebration-content')).toBeVisible()
}

const retryButton = (page: Page) => page.getByRole('button', { name: /Gõ lại bài này/ })

const historyAccuracies = (page: Page) =>
  page.evaluate((key) => {
    const raw = localStorage.getItem(key)
    const history: { accuracy: number }[] = raw ? JSON.parse(raw).state.history : []
    return history.map((entry) => entry.accuracy)
  }, RECORDS_KEY)

test.describe('classroom accuracy goal', () => {
  test('AC-05 AC-06 a missed lesson is saved once and can be retried', async ({ page }) => {
    const saves = await mockApi(page, 90)
    await openTopRowLesson(page)
    await expect(page.locator('.intro-goal')).toContainText('90%')
    await startLesson(page)
    await playWithMistakes(page)

    await expect(page.locator('.celebration-goal')).toContainText('50%')
    await expect(page.locator('.celebration-goal')).toContainText('90%')
    await expect.poll(() => saves.length).toBe(1)
    await page.waitForTimeout(500)
    expect(saves).toHaveLength(1)
    expect(saves[0]).toMatchObject({ gameMode: 'lesson', accuracy: 50 })
    expect(await historyAccuracies(page)).toEqual([50])

    await retryButton(page).click()
    await expect(page.locator('.celebration-content')).toHaveCount(0)
    expect(await textToType(page)).toMatch(TOP_ROW)
    expect(saves).toHaveLength(1)
  })

  test('AC-07 the third miss offers the easier lesson', async ({ page }) => {
    await mockApi(page, 90)
    await openTopRowLesson(page)
    await startLesson(page)
    const easier = page.locator('.btn-easier-lesson')
    for (const last of [false, false, true]) {
      await playWithMistakes(page)
      await expect(easier).toHaveCount(last ? 1 : 0)
      if (!last) await retryButton(page).click()
    }
    await easier.click()
    await expect(page.locator('#lesson-intro-title')).toHaveText('Home Row')
    await startLesson(page)
    await expect(page.locator('.celebration-content')).toHaveCount(0)
  })

  test('AC-05 a goal of 0 keeps the usual screens', async ({ page }) => {
    await mockApi(page, 0)
    await openTopRowLesson(page)
    await expect(page.locator('.intro-goal')).toHaveCount(0)
    await startLesson(page)
    await playWithMistakes(page)
    await expect(page.locator('.celebration-goal')).toHaveCount(0)
    await expect(retryButton(page)).toHaveCount(0)
  })
})
