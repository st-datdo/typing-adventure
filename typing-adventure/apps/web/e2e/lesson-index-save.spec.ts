import { expect, test, type Page, type Route } from '@playwright/test'
import { seedSettings, textToType, typeText } from './helpers/kr'

const ZERO = { easy: 0, medium: 0, hard: 0 }
const TOP_ROW_INDEX = 1

const json = (route: Route, data: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })

async function mockApi(page: Page): Promise<Record<string, unknown>[]> {
  const saved: Record<string, unknown>[] = []
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const request = route.request()
      switch (`${request.method()} ${new URL(request.url()).pathname}`) {
        case 'GET /api/auth/session':
          return json(route, {
            user: { id: 'u1', name: 'Bin', email: 'bin@x.io' },
            expires: '2099-01-01T00:00:00.000Z',
          })
        case 'GET /api/sessions/stats':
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
        case 'POST /api/sessions':
          saved.push(request.postDataJSON())
          return json(route, { success: true, data: { id: 's1' } })
        case 'POST /api/achievements/check':
          return json(route, { success: true, data: { newUnlocks: [] } })
        case 'GET /api/sessions':
        case 'GET /api/achievements':
          return json(route, { success: true, data: [] })
        default:
          return json(route, { success: false, error: 'not mocked' }, 503)
      }
    },
  )
  return saved
}

test('AC-01 a finished lesson is saved with its lesson index', async ({ page }) => {
  const saved = await mockApi(page)
  await seedSettings(page, {
    ageGroup: 'kid',
    lang: 'vi',
    soundEnabled: false,
    postureSeen: true,
    wordCount: 3,
  })
  await page.goto('/')
  await page.locator('.word-display .char').first().waitFor()
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('radio', { name: /Bài học/ }).click()
  await page.getByRole('radio', { name: /Top Row/ }).click()
  await page.keyboard.press('Escape')
  await page.locator('.lesson-intro .intro-start').click()
  await expect(page.locator('.hidden-input')).toBeFocused()

  await typeText(page, (await textToType(page)).replace(/\s/g, ' '), 30)
  await expect(page.locator('.celebration-content')).toBeVisible()

  await expect.poll(() => saved.length).toBe(1)
  expect(saved[0]).toMatchObject({ gameMode: 'lesson', lessonIndex: TOP_ROW_INDEX })
})
