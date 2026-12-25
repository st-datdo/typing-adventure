import { expect, test, type Page, type Route } from '@playwright/test'
import { startCustomText } from './helpers/hf'
import { seedSettings, textToType, typeText } from './helpers/kr'

const RECORDS_KEY = 'typingAdventure_records'
const TEXT = 'cat dog'
const SESSION = 'GET /api/auth/session'
const LOGIN_SYNC = 'GET /api/sessions/stats'
const SAVE = 'POST /api/sessions'

interface MockApi {
  loggedIn: boolean
  sessionGate: Promise<void>
  count: (key: string) => number
}

const json = (route: Route, data: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })

async function mockApi(page: Page, loggedIn: boolean): Promise<MockApi> {
  const log: string[] = []
  const api: MockApi = {
    loggedIn,
    sessionGate: Promise.resolve(),
    count: (key) => log.filter((entry) => entry === key).length,
  }
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const key = `${route.request().method()} ${new URL(route.request().url()).pathname}`
      log.push(key)
      switch (key) {
        case SESSION:
          await api.sessionGate
          return json(
            route,
            api.loggedIn
              ? {
                  user: { id: 'u1', name: 'Bin', email: 'bin@x.io' },
                  expires: '2099-01-01T00:00:00.000Z',
                }
              : null,
          )
        case SAVE:
          return json(route, { success: true, data: { session: {}, records: {} } })
        case 'POST /api/achievements/check':
          return json(route, { success: true, data: { newUnlocks: [] } })
        case 'GET /api/achievements':
        case 'GET /api/sessions':
          return json(route, { success: true, data: [] })
        default:
          return json(route, { success: false, error: 'not mocked' }, 503)
      }
    },
  )
  return api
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

async function typeToTheEnd(page: Page) {
  await expect.poll(() => textToType(page)).toBe(TEXT)
  await typeText(page, TEXT, 30)
  await expect(page.locator('.celebration-content')).toBeVisible()
}

async function playOneGame(page: Page) {
  await startCustomText(page, TEXT)
  await typeToTheEnd(page)
}

const localGames = (page: Page) =>
  page.evaluate((key) => {
    const raw = localStorage.getItem(key)
    if (!raw) return { totalGames: 0, history: 0 }
    const { records, history } = JSON.parse(raw).state
    return { totalGames: records.totalGames, history: history.length }
  }, RECORDS_KEY)

test('AC-01 a session refresh does not save the open result again', async ({ page }) => {
  const api = await mockApi(page, true)
  await boot(page)
  await playOneGame(page)
  await expect.poll(() => api.count(SAVE)).toBe(1)

  const before = api.count(SESSION)
  await expect
    .poll(async () => {
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
      return api.count(SESSION)
    })
    .toBeGreaterThan(before)
  await page.waitForTimeout(500)

  await expect(page.locator('.celebration-content')).toBeVisible()
  expect(api.count(SAVE)).toBe(1)
})

test('AC-02 coming back to an open result neither saves nor records it again', async ({ page }) => {
  const api = await mockApi(page, true)
  await boot(page)
  await playOneGame(page)
  await expect.poll(() => api.count(SAVE)).toBe(1)
  await expect.poll(() => localGames(page)).toEqual({ totalGames: 1, history: 1 })
  const loginSyncs = api.count(LOGIN_SYNC)

  await page.locator('.side-nav a[href="/games"]').evaluate((el: HTMLElement) => el.click())
  await page.waitForURL('**/games')
  await expect(page.locator('.celebration-content')).toHaveCount(0)
  await page.goBack()
  await expect(page.locator('.celebration-content')).toBeVisible()
  await expect.poll(() => api.count(LOGIN_SYNC)).toBeGreaterThan(loginSyncs)
  await page.waitForTimeout(500)

  expect(api.count(SAVE)).toBe(1)
  expect(await localGames(page)).toEqual({ totalGames: 1, history: 1 })
})

test('AC-03 two games in a row are both saved', async ({ page }) => {
  const api = await mockApi(page, true)
  await boot(page)
  await playOneGame(page)
  await expect.poll(() => api.count(SAVE)).toBe(1)

  await page.locator('.celebration-actions .ui-btn--go').click()
  await expect(page.locator('.celebration-content')).toHaveCount(0)
  await typeToTheEnd(page)

  await expect.poll(() => api.count(SAVE)).toBe(2)
  await page.waitForTimeout(500)
  expect(api.count(SAVE)).toBe(2)
  expect(await localGames(page)).toEqual({ totalGames: 2, history: 2 })
})

test('AC-05 a guest game is recorded locally and never sent', async ({ page }) => {
  const api = await mockApi(page, false)
  await boot(page)
  await playOneGame(page)
  await page.waitForTimeout(500)

  expect(api.count(SAVE)).toBe(0)
  expect(await localGames(page)).toEqual({ totalGames: 1, history: 1 })
})

test('AC-06 a game finished while the session is loading is saved once it arrives', async ({
  page,
}) => {
  const api = await mockApi(page, false)
  await boot(page)

  let release = () => {}
  api.sessionGate = new Promise((resolve) => {
    release = resolve
  })
  api.loggedIn = true
  const before = api.count(SESSION)
  await page.evaluate(() => {
    const channel = new BroadcastChannel('next-auth')
    channel.postMessage({ event: 'session', data: { trigger: 'getSession' } })
    channel.close()
  })
  await expect.poll(() => api.count(SESSION)).toBeGreaterThan(before)

  await playOneGame(page)
  await page.waitForTimeout(500)
  expect(api.count(SAVE)).toBe(0)

  release()
  await expect.poll(() => api.count(SAVE)).toBe(1)
  await page.waitForTimeout(500)
  expect(api.count(SAVE)).toBe(1)
})
