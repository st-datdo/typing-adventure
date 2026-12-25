import { expect, test, type Page, type Route } from '@playwright/test'
import { encode } from 'next-auth/jwt'

const COOKIE = 'authjs.session-token'
const SETTLE_MS = 700
const TOTAL = 100
const USER = { id: 'u1', name: 'Bin', email: 'bin@x.io' }

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const json = (route: Route, data: unknown) =>
  route
    .fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) })
    .catch(() => undefined)

interface Call {
  method: string
  path: string
  query: Record<string, string>
}

function userRow(name: string) {
  return {
    id: 'target',
    email: 'target@x.io',
    name,
    avatar: '🦊',
    role: 'USER',
    createdAt: '2026-01-01T00:00:00.000Z',
    records: null,
  }
}

function rankRow(name: string) {
  return { rank: 1, userId: 'p1', name, avatar: '🦊', wpm: 30, accuracy: 95, score: 1000 }
}

async function mockApi(page: Page, delays: Record<string, number> = {}): Promise<Call[]> {
  const calls: Call[] = []
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const url = new URL(route.request().url())
      const path = url.pathname
      const method = route.request().method()
      const query = Object.fromEntries(url.searchParams)
      if (path === '/api/auth/session') {
        return json(route, { user: USER, expires: '2099-01-01T00:00:00.000Z' })
      }
      const isList = path.startsWith('/api/admin/users') || path.startsWith('/api/leaderboard')
      if (!isList) return json(route, { success: true, data: {} })
      calls.push({ method, path, query })
      const meta = { total: TOTAL, page: 1, limit: 20 }
      if (path === '/api/admin/users') {
        const search = query.search ?? 'all'
        await sleep(delays[search] ?? 0)
        const data = [userRow(`user-${search}-p${query.page}`)]
        return json(route, { success: true, data, meta })
      }
      if (path === '/api/leaderboard/friends') {
        return json(route, { success: true, data: [rankRow('friends-row')] })
      }
      if (path === '/api/leaderboard') {
        await sleep(delays[query.level] ?? 0)
        const name = `${query.mode}-${query.level}-${query.period}-o${query.offset ?? 0}`
        return json(route, { success: true, data: [rankRow(name)], meta })
      }
      return json(route, { success: true, data: {} })
    },
  )
  return calls
}

async function signIn(page: Page, baseURL: string) {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET must be set to the value used by the web server')
  const value = await encode({ token: { ...USER, sub: USER.id }, secret, salt: COOKIE })
  await page.context().addCookies([{ name: COOKIE, value, url: baseURL }])
}

async function take(calls: Call[]): Promise<Call[]> {
  await sleep(SETTLE_MS)
  return calls.splice(0)
}

const searchBox = (page: Page) => page.getByPlaceholder('Search by name or email...')
const userName = (page: Page, name: string) => page.getByText(name, { exact: true })
const usersCall = (pageNo: number, search: string): Call => ({
  method: 'GET',
  path: '/api/admin/users',
  query: { page: String(pageNo), limit: '20', search },
})

async function openUsers(page: Page, baseURL = '', delays?: Record<string, number>) {
  await signIn(page, baseURL)
  const calls = await mockApi(page, delays)
  await page.goto('/admin/users')
  await expect(userName(page, 'user-all-p1')).toBeVisible({ timeout: 20_000 })
  await take(calls)
  return calls
}

const modeSelect = (page: Page) => page.locator('.social-filters select').nth(0)
const levelSelect = (page: Page) => page.locator('.social-filters select').nth(1)
const tab = (page: Page, name: string) => page.getByRole('tab', { name })
const rankName = (page: Page, name: string) => page.locator('.lb-name', { hasText: name })
const rankCall = (mode: string, level: string, period: string, offset = 0): Call => ({
  method: 'GET',
  path: '/api/leaderboard',
  query: { mode, level, period, limit: '20', ...(offset ? { offset: String(offset) } : {}) },
})

async function openLeaderboard(page: Page, delays?: Record<string, number>) {
  const calls = await mockApi(page, delays)
  await page.goto('/leaderboard')
  await expect(rankName(page, 'classic-medium-all-o0')).toBeVisible({ timeout: 20_000 })
  await take(calls)
  return calls
}

async function goToRankPage3(page: Page, calls: Call[]) {
  for (const n of [2, 3]) {
    await page.getByRole('button', { name: 'Sau →' }).click()
    await expect(page.getByText(`Trang ${n}/5`)).toBeVisible()
  }
  await take(calls)
}

test.describe('admin users', () => {
  const submits: [string, (page: Page) => Promise<void>][] = [
    ['a typing pause', async () => undefined],
    ['Enter', (page) => searchBox(page).press('Enter')],
    ['the Search button', (page) => page.getByRole('button', { name: 'Search' }).click()],
  ]
  for (const [label, submit] of submits) {
    test(`AC-01: five keystrokes then ${label} send one request`, async ({ page, baseURL }) => {
      const calls = await openUsers(page, baseURL)
      await searchBox(page).pressSequentially('alice', { delay: 40 })
      await submit(page)
      await expect(userName(page, 'user-alice-p1')).toBeVisible()
      expect(await take(calls)).toEqual([usersCall(1, 'alice')])
    })
  }

  test('AC-02: a new keyword on page 3 searches page 1 once', async ({ page, baseURL }) => {
    const calls = await openUsers(page, baseURL)
    for (const n of [2, 3]) {
      await page.getByRole('button', { name: 'Next →' }).click()
      await expect(userName(page, `user-all-p${n}`)).toBeVisible()
    }
    await take(calls)
    await searchBox(page).pressSequentially('alice')
    await expect(userName(page, 'user-alice-p1')).toBeVisible()
    await expect(page.getByText('Page 1/5')).toBeVisible()
    expect(await take(calls)).toEqual([usersCall(1, 'alice')])
  })

  test('AC-04: a late old response does not replace the new list', async ({ page, baseURL }) => {
    const calls = await openUsers(page, baseURL, { old: 1500 })
    await searchBox(page).fill('old')
    await searchBox(page).press('Enter')
    await expect.poll(() => calls.length).toBe(1)
    await searchBox(page).fill('new')
    await searchBox(page).press('Enter')
    await expect(userName(page, 'user-new-p1')).toBeVisible()
    await page.waitForTimeout(2000)
    await expect(userName(page, 'user-new-p1')).toBeVisible()
  })

  test('AC-04: loading stays until the new response arrives', async ({ page, baseURL }) => {
    const calls = await openUsers(page, baseURL, { old: 500, new: 2500 })
    await searchBox(page).fill('old')
    await searchBox(page).press('Enter')
    await expect.poll(() => calls.length).toBe(1)
    await searchBox(page).fill('new')
    await searchBox(page).press('Enter')
    await page.waitForTimeout(1200)
    await expect(page.locator('.admin-table-wrap .admin-loading')).toBeVisible()
    await expect(userName(page, 'user-new-p1')).toBeVisible()
  })

  test('AC-05: next and prev keep the keyword', async ({ page, baseURL }) => {
    const calls = await openUsers(page, baseURL)
    await searchBox(page).fill('alice')
    await expect(userName(page, 'user-alice-p1')).toBeVisible()
    await take(calls)
    await page.getByRole('button', { name: 'Next →' }).click()
    await expect(userName(page, 'user-alice-p2')).toBeVisible()
    expect(await take(calls)).toEqual([usersCall(2, 'alice')])
    await page.getByRole('button', { name: '← Prev' }).click()
    await expect(userName(page, 'user-alice-p1')).toBeVisible()
    expect(await take(calls)).toEqual([usersCall(1, 'alice')])
  })

  test('AC-06: changing a role sends PUT then reloads once', async ({ page, baseURL }) => {
    const calls = await openUsers(page, baseURL)
    await searchBox(page).fill('alice')
    await expect(userName(page, 'user-alice-p1')).toBeVisible()
    await page.getByRole('button', { name: 'Next →' }).click()
    await expect(userName(page, 'user-alice-p2')).toBeVisible()
    await take(calls)
    page.on('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Promote' }).click()
    expect(await take(calls)).toEqual([
      { method: 'PUT', path: '/api/admin/users/target', query: {} },
      usersCall(2, 'alice'),
    ])
  })
})

test.describe('leaderboard', () => {
  const filters: [string, (page: Page) => Promise<unknown>, Call][] = [
    [
      'mode',
      (page) => modeSelect(page).selectOption('lesson'),
      rankCall('lesson', 'medium', 'all'),
    ],
    ['level', (page) => levelSelect(page).selectOption('hard'), rankCall('classic', 'hard', 'all')],
    ['period', (page) => tab(page, 'Tuần').click(), rankCall('classic', 'medium', 'weekly')],
  ]
  for (const [label, change, expected] of filters) {
    test(`AC-03: changing ${label} on page 3 sends one request`, async ({ page }) => {
      const calls = await openLeaderboard(page)
      await goToRankPage3(page, calls)
      await change(page)
      await expect(page.getByText('Trang 1/5')).toBeVisible()
      expect(await take(calls)).toEqual([expected])
    })
  }

  test('AC-03: switching to friends and back sends one request each', async ({ page }) => {
    const calls = await openLeaderboard(page)
    await goToRankPage3(page, calls)
    await tab(page, 'Bạn bè').click()
    await expect(rankName(page, 'friends-row')).toBeVisible()
    expect(await take(calls)).toEqual([
      {
        method: 'GET',
        path: '/api/leaderboard/friends',
        query: { mode: 'classic', level: 'medium' },
      },
    ])
    await tab(page, 'Toàn cầu').click()
    await expect(rankName(page, 'classic-medium-all-o0')).toBeVisible()
    expect(await take(calls)).toEqual([rankCall('classic', 'medium', 'all')])
  })

  test('AC-04: a late old response does not replace the new list', async ({ page }) => {
    const calls = await openLeaderboard(page, { easy: 1500 })
    await levelSelect(page).selectOption('easy')
    await expect.poll(() => calls.length).toBe(1)
    await levelSelect(page).selectOption('hard')
    await expect(rankName(page, 'classic-hard-all-o0')).toBeVisible()
    await page.waitForTimeout(2000)
    await expect(rankName(page, 'classic-hard-all-o0')).toBeVisible()
  })

  test('AC-04: loading stays until the new response arrives', async ({ page }) => {
    const calls = await openLeaderboard(page, { easy: 500, hard: 2500 })
    await levelSelect(page).selectOption('easy')
    await expect.poll(() => calls.length).toBe(1)
    await levelSelect(page).selectOption('hard')
    await page.waitForTimeout(1200)
    await expect(page.locator('.social-loading')).toBeVisible()
    await expect(rankName(page, 'classic-hard-all-o0')).toBeVisible()
  })

  test('AC-05: next and prev keep the filters', async ({ page }) => {
    const calls = await openLeaderboard(page)
    await modeSelect(page).selectOption('lesson')
    await levelSelect(page).selectOption('hard')
    await tab(page, 'Tuần').click()
    await expect(rankName(page, 'lesson-hard-weekly-o0')).toBeVisible()
    await take(calls)
    await page.getByRole('button', { name: 'Sau →' }).click()
    await expect(rankName(page, 'lesson-hard-weekly-o20')).toBeVisible()
    expect(await take(calls)).toEqual([rankCall('lesson', 'hard', 'weekly', 20)])
    await page.getByRole('button', { name: '← Trước' }).click()
    await expect(rankName(page, 'lesson-hard-weekly-o0')).toBeVisible()
    expect(await take(calls)).toEqual([rankCall('lesson', 'hard', 'weekly')])
  })
})
