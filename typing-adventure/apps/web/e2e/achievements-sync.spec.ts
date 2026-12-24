import { expect, test, type Page, type Route } from '@playwright/test'
import { seedSettings, textToType, typeText } from './helpers/kr'
import { startCustomText } from './helpers/hf'

const RECORDS_KEY = 'typingAdventure_records'
const ZERO = { easy: 0, medium: 0, hard: 0 }
const CHECK = 'POST /api/achievements/check'
const LIST = 'GET /api/achievements'
const SAVE = 'POST /api/sessions'

interface MockOptions {
  loggedIn: boolean
  saveOk?: boolean
  serverUnlocked?: string[]
}

const json = (route: Route, data: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })

async function mockApi(page: Page, options: MockOptions): Promise<string[]> {
  const { loggedIn, saveOk = true, serverUnlocked = [] } = options
  const log: string[] = []
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const key = `${route.request().method()} ${new URL(route.request().url()).pathname}`
      log.push(key)
      if (key === 'GET /api/auth/session') {
        return json(
          route,
          loggedIn
            ? {
                user: { id: 'u1', name: 'Bin', email: 'bin@x.io' },
                expires: '2099-01-01T00:00:00.000Z',
              }
            : null,
        )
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
      if (key === SAVE) {
        await new Promise((resolve) => setTimeout(resolve, 300))
        log.push(saveOk ? 'save ok' : 'save failed')
        return saveOk
          ? json(route, { success: true, data: { session: {}, records: {} } })
          : json(route, { success: false, error: 'Failed to save session' }, 500)
      }
      if (key === CHECK) return json(route, { success: true, data: { newUnlocks: [] } })
      if (key === LIST) {
        return json(route, {
          success: true,
          data: ['first_game', 'games_10', 'perfect'].map((id) => ({
            id,
            icon: '',
            nameKey: '',
            descKey: '',
            unlocked: serverUnlocked.includes(id),
            unlockedAt: null,
          })),
        })
      }
      return json(route, { success: false, error: 'not mocked' }, 503)
    },
  )
  return log
}

async function boot(page: Page) {
  await seedSettings(page, {
    ageGroup: 'big',
    lang: 'vi',
    soundEnabled: false,
    postureSeen: true,
  })
  await page.goto('/')
  await page.locator('.word-display .char').first().waitFor()
}

async function playOneGame(page: Page) {
  await startCustomText(page, 'cat dog')
  await typeText(page, await textToType(page), 30)
  await expect(page.locator('.celebration-content')).toBeVisible()
}

const waitForLoginSync = (log: string[]) => expect.poll(() => log).toContain(LIST)

const localUnlocked = (page: Page) =>
  page.evaluate((key) => {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw).state.unlockedAchievements : []
  }, RECORDS_KEY)

const gameCalls = (log: string[], from: number) =>
  log.slice(from).filter((key) => key === SAVE || key === CHECK || key.startsWith('save '))

test.describe('achievement sync', () => {
  test('AC-04 the grid shows exactly the server achievements after logging in', async ({
    page,
  }) => {
    const log = await mockApi(page, {
      loggedIn: true,
      serverUnlocked: ['first_game', 'perfect'],
    })
    await boot(page)
    await waitForLoginSync(log)

    await page.getByRole('button', { name: 'Menu' }).click()
    await page
      .locator('.side-nav-actions')
      .getByRole('button', { name: /Cài đặt/ })
      .click()
    await page.getByRole('dialog').locator('.ui-btn--sun').click()

    await expect(page.locator('.achievements-grid')).toBeVisible()
    await expect(page.locator('.ach--unlocked')).toHaveCount(2)
  })

  test('AC-05 a saved game is followed by one check', async ({ page }) => {
    const log = await mockApi(page, { loggedIn: true })
    await boot(page)
    await waitForLoginSync(log)
    const from = log.length

    await playOneGame(page)

    await expect.poll(() => gameCalls(log, from)).toContain(CHECK)
    await page.waitForTimeout(500)
    expect(gameCalls(log, from)).toEqual([SAVE, 'save ok', CHECK])
  })

  test('AC-05 a game that failed to save is not followed by a check', async ({ page }) => {
    const log = await mockApi(page, { loggedIn: true, saveOk: false })
    await boot(page)
    await waitForLoginSync(log)
    const from = log.length

    await playOneGame(page)

    await expect(page.locator('.sync--offline')).toBeVisible()
    await page.waitForTimeout(500)
    expect(gameCalls(log, from)).toEqual([SAVE, 'save failed'])
  })

  test('AC-05 a guest unlocks first_game locally without calling the achievement API', async ({
    page,
  }) => {
    const log = await mockApi(page, { loggedIn: false })
    await boot(page)

    await playOneGame(page)

    await expect.poll(() => localUnlocked(page)).toContain('first_game')
    await page.waitForTimeout(500)
    expect(log.filter((key) => key.includes('/api/achievements'))).toEqual([])
    expect(log).not.toContain(SAVE)
  })
})
