import { expect, test, type Page, type Route } from '@playwright/test'
import { seedSettings, textToType, typeText } from './helpers/kr'

const ZERO = { easy: 0, medium: 0, hard: 0 }
const PROFILE = 'GET /api/users/me'
const STATS = 'GET /api/sessions/stats'
const HISTORY = 'GET /api/sessions'
const CHECK = 'POST /api/achievements/check'
const LIST = 'GET /api/achievements'
const PROGRESS = 'GET /api/users/me/progress'
const SAVE_PROGRESS = 'PUT /api/users/me/progress'
const LOADS = [PROFILE, STATS, HISTORY, CHECK, LIST, PROGRESS]

const BODIES: Record<string, unknown> = {
  [PROFILE]: {
    id: 'u1',
    name: 'Bin',
    email: 'bin@x.io',
    avatar: '🧒',
    settings: { ageGroup: 'big', lang: 'vi', postureSeen: true },
  },
  [STATS]: {
    bestWpm: ZERO,
    bestAccuracy: ZERO,
    bestScore: ZERO,
    totalGames: 0,
    totalWords: 0,
    dayStreak: 0,
    maxDayStreak: 0,
    lastPlayDate: null,
  },
  [HISTORY]: [],
  [CHECK]: { newUnlocks: [] },
  [LIST]: [],
  [PROGRESS]: {},
}

const json = (route: Route, data: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })

async function mockApi(page: Page) {
  const log: string[] = []
  const done: string[] = []
  const saved: { campaign: Record<string, number> }[] = []
  const state = { hangProfile: false }
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const key = `${route.request().method()} ${new URL(route.request().url()).pathname}`
      log.push(key)
      if (key === 'GET /api/auth/session') {
        return json(route, {
          user: { id: 'u1', name: 'Bin', email: 'bin@x.io' },
          expires: '2099-01-01T00:00:00.000Z',
        })
      }
      if (key === PROFILE && state.hangProfile) return
      if (key === SAVE_PROGRESS) {
        const { data } = route.request().postDataJSON()
        saved.push(data)
        return json(route, { success: true, data })
      }
      if (key in BODIES) {
        await json(route, { success: true, data: BODIES[key] })
        done.push(key)
        return
      }
      return json(route, { success: false, error: 'not mocked' }, 503)
    },
  )
  return { log, done, saved, state }
}

async function openHome(page: Page) {
  const api = await mockApi(page)
  await seedSettings(page, {
    ageGroup: 'big',
    lang: 'vi',
    soundEnabled: false,
    postureSeen: true,
  })
  await page.goto('/')
  await page.locator('.word-display .char').first().waitFor()
  await expect.poll(() => LOADS.filter((key) => !api.done.includes(key))).toEqual([])
  await page.waitForTimeout(500)
  return api
}

async function openFromMenu(page: Page, href: string) {
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.locator(`.side-nav a[href="${href}"]`).click()
  await page.waitForURL(`**${href}`)
}

async function goHome(page: Page) {
  await page.locator('.ui-topbar a[href="/"]').click()
  await page.waitForURL((url) => url.pathname === '/')
  await page.locator('.word-display .char').first().waitFor()
}

async function finishFirstStage(page: Page) {
  await page.locator('.adv-stage').first().click()
  await expect(page.locator('.adv-hidden-input')).toBeFocused()
  await typeText(page, await textToType(page), 60)
  await expect(page.locator('.adv-result')).toBeVisible()
}

const loadsSince = (log: string[], from: number) =>
  log.slice(from).filter((key) => LOADS.includes(key))

test.describe('returning to the home page', () => {
  test('AC-01 AC-02 shows the typing screen without loading the user again', async ({ page }) => {
    const { log, state } = await openHome(page)
    const from = log.length
    state.hangProfile = true

    await openFromMenu(page, '/games')
    await goHome(page)
    await page.waitForTimeout(1_000)

    expect(loadsSince(log, from)).toEqual([])
  })

  test('AC-02 still saves child progress that changes after coming back', async ({ page }) => {
    const { log, saved } = await openHome(page)
    const from = log.length
    await openFromMenu(page, '/games')
    await goHome(page)

    await openFromMenu(page, '/adventure')
    await finishFirstStage(page)

    await expect.poll(() => saved.at(-1)?.campaign['beach-1'] ?? 0).toBeGreaterThanOrEqual(1)
    expect(loadsSince(log, from)).toEqual([])
  })

  test('AC-02 sends progress left unsent when its page was closed', async ({ page }) => {
    const { log, saved } = await openHome(page)
    const from = log.length

    await openFromMenu(page, '/adventure')
    await finishFirstStage(page)
    await page.locator('.ui-topbar button').first().click()
    await goHome(page)

    await expect.poll(() => saved.at(-1)?.campaign['beach-1'] ?? 0).toBeGreaterThanOrEqual(1)
    expect(loadsSince(log, from)).toEqual([])
  })
})
