import { expect, test, type BrowserContext, type Page, type Route } from '@playwright/test'
import { encode } from 'next-auth/jwt'

const SECRET = process.env.AUTH_SECRET
const COOKIE = 'authjs.session-token'
const STATS = '/api/admin/stats'
const ME = '/api/users/me'
const SESSION = '/api/auth/session'

interface MockState {
  role: 'ADMIN' | 'USER'
  session: boolean
  meStatus: number
  statsStatus: number
}

const json = (route: Route, data: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })

const STATS_DATA = {
  totalUsers: 4321,
  totalSessions: 0,
  sessionsToday: 0,
  avgWpm: 0,
  dau: 0,
  wau: 0,
  mau: 0,
  dailySessions: [],
  userGrowth: [],
  wpmTrend: [],
  topWordPacks: [],
  activeRooms: [],
}

async function signIn(context: BrowserContext, baseURL: string) {
  const value = await encode({
    token: { id: 'u1', sub: 'u1', name: 'An', email: 'an@x.io', parentId: null },
    secret: SECRET as string,
    salt: COOKIE,
  })
  await context.addCookies([{ name: COOKIE, value, url: baseURL, httpOnly: true, sameSite: 'Lax' }])
}

async function mockApi(page: Page, overrides: Partial<MockState> = {}) {
  const state: MockState = {
    role: 'ADMIN',
    session: true,
    meStatus: 200,
    statsStatus: 200,
    ...overrides,
  }
  const requests: URL[] = []
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const url = new URL(route.request().url())
      requests.push(url)
      switch (url.pathname) {
        case SESSION:
          return json(
            route,
            state.session
              ? {
                  user: { id: 'u1', name: 'An', email: 'an@x.io', parentId: null },
                  expires: '2099-01-01T00:00:00.000Z',
                }
              : null,
          )
        case ME:
          return state.meStatus === 200
            ? json(route, { success: true, data: { id: 'u1', role: state.role, records: null } })
            : json(route, { success: false, error: 'Failed to fetch profile' }, state.meStatus)
        case STATS:
          return state.statsStatus === 200
            ? json(route, { success: true, data: STATS_DATA })
            : json(route, { success: false, error: 'Failed' }, state.statsStatus)
        case '/api/admin/users':
        case '/api/admin/classrooms':
        case '/api/wordpacks':
          return json(route, { success: true, data: [], meta: { total: 0, page: 1, limit: 20 } })
        case '/api/analytics/mistake-heatmap':
          return json(route, { success: true, data: {} })
        default:
          return json(route, { success: false, error: 'not mocked' }, 503)
      }
    },
  )
  const count = (pathname: string) => requests.filter((url) => url.pathname === pathname).length
  const stats = () => requests.filter((url) => url.pathname === STATS)
  return { state, count, stats }
}

const sidebar = (page: Page) => page.locator('.admin-sidebar')
const title = (page: Page, name: string) => page.locator('h1.admin-page-title', { hasText: name })
const denied = (page: Page) => page.getByText('Access denied. Admin only.')

test.skip(!SECRET, 'AUTH_SECRET must be set for both the test and the server')

test.beforeEach(async ({ context, baseURL }) => {
  await signIn(context, baseURL as string)
})

for (const [path, name] of [
  ['/admin/users', 'Users'],
  ['/admin/words', 'Word Packs'],
  ['/admin/classroom', 'Classroom'],
  ['/admin/heatmap', 'Mistake Heatmap'],
]) {
  test(`AC-01: ${path} opens without requesting stats`, async ({ page }) => {
    const api = await mockApi(page)
    await page.goto(path)
    await expect(sidebar(page)).toBeVisible()
    await expect(title(page, name)).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(api.count(ME)).toBeGreaterThan(0)
    expect(api.stats()).toHaveLength(0)
  })
}

test('AC-02: only the dashboard page requests stats', async ({ page }) => {
  const api = await mockApi(page)
  await page.goto('/admin/dashboard')
  await expect(page.getByText('4321')).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(api.stats().length).toBeGreaterThan(0)
  expect(api.stats().every((url) => url.searchParams.has('days'))).toBe(true)
})

test('AC-03: a session refresh keeps the page and does not check access again', async ({
  page,
}) => {
  const api = await mockApi(page)
  await page.goto('/admin/users')
  const search = page.getByPlaceholder('Search by name or email...')
  await search.fill('binh')
  await page.waitForLoadState('networkidle')
  const meCalls = api.count(ME)
  const sessionCalls = api.count(SESSION)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect.poll(() => api.count(SESSION)).toBeGreaterThan(sessionCalls)
  await page.waitForTimeout(500)
  expect(api.count(ME)).toBe(meCalls)
  await expect(search).toHaveValue('binh')
})

test('AC-04: role USER sees access denied', async ({ page }) => {
  await mockApi(page, { role: 'USER' })
  await page.goto('/admin/users')
  await expect(denied(page)).toBeVisible()
  await expect(sidebar(page)).toHaveCount(0)
})

test('AC-04: a missing session sees access denied', async ({ page }) => {
  await mockApi(page, { session: false })
  await page.goto('/admin/users')
  await expect(denied(page)).toBeVisible()
  await expect(sidebar(page)).toHaveCount(0)
})

test('AC-05: a stats failure does not lock the admin out', async ({ page }) => {
  await mockApi(page, { statsStatus: 500 })
  await page.goto('/admin/dashboard')
  await expect(page.getByText('Failed to load stats.')).toBeVisible()
  await expect(sidebar(page)).toBeVisible()
  await expect(denied(page)).toHaveCount(0)
  await sidebar(page).getByRole('link', { name: 'Users' }).click()
  await expect(title(page, 'Users')).toBeVisible()
})

test('AC-06: a failed access check can be retried', async ({ page }) => {
  const api = await mockApi(page, { meStatus: 500 })
  await page.goto('/admin/users')
  await expect(page.getByText('Could not verify admin access.')).toBeVisible()
  await expect(sidebar(page)).toHaveCount(0)
  await expect(title(page, 'Users')).toHaveCount(0)
  await expect(denied(page)).toHaveCount(0)
  api.state.meStatus = 200
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(sidebar(page)).toBeVisible()
  await expect(title(page, 'Users')).toBeVisible()
})
