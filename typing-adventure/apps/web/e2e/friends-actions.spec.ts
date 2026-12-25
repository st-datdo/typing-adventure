import { expect, test, type Page, type Route } from '@playwright/test'
import { encode } from 'next-auth/jwt'

const COOKIE = 'authjs.session-token'
const SETTLE_MS = 700
const USER = { id: 'u1', name: 'Bin', email: 'bin@x.io' }
const FRIENDS = '/api/friends'
const REQUESTS = '/api/friends/requests'

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const json = (route: Route, data: unknown) =>
  route
    .fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) })
    .catch(() => undefined)

const friendRow = (friendshipId: string, name: string) => ({
  friendshipId,
  id: `user-${friendshipId}`,
  name,
  avatar: '🦊',
  bestWpm: 20,
  totalGames: 3,
  lastPlayDate: null,
})

const requestRow = (friendshipId: string, name: string, type: 'received' | 'sent') => ({
  friendshipId,
  type,
  user: { id: `user-${friendshipId}`, name, avatar: '🐼', email: `${friendshipId}@x.io` },
  createdAt: '2026-01-01T00:00:00.000Z',
})

interface HeldGet {
  path: string
  release: () => void
}

class FakeServer {
  friends = [friendRow('f1', 'An'), friendRow('f2', 'Cu')]
  received = [requestRow('r1', 'Dung', 'received'), requestRow('r2', 'Giang', 'received')]
  sent = [requestRow('s1', 'Hoa', 'sent')]
  log: string[] = []
  heldPaths = new Set<string>()
  held: HeldGet[] = []
  failWrites = false

  async handle(route: Route) {
    const req = route.request()
    const path = new URL(req.url()).pathname
    const method = req.method()
    if (path === '/api/auth/session') {
      return json(route, { user: USER, expires: '2099-01-01T00:00:00.000Z' })
    }
    if (!path.startsWith(FRIENDS)) return json(route, { success: true, data: {} })

    this.log.push(`${method} ${path}`)
    if (method !== 'GET' && this.failWrites) {
      return json(route, { success: false, error: 'Server says no' })
    }
    if (method === 'GET') {
      const data = structuredClone(
        path === REQUESTS ? { received: this.received, sent: this.sent } : this.friends,
      )
      if (this.heldPaths.has(path)) {
        await new Promise<void>((release) => this.held.push({ path, release }))
      }
      return json(route, { success: true, data })
    }
    if (method === 'POST') {
      this.sent.push(requestRow('s9', 'Khoa', 'sent'))
      return json(route, { success: true, data: { id: 's9' } })
    }
    const id = path.split('/').pop() ?? ''
    if (method === 'PUT') {
      const accepted = this.received.find((r) => r.friendshipId === id)
      if (accepted) this.friends.push(friendRow(id, accepted.user.name))
    } else {
      this.friends = this.friends.filter((f) => f.friendshipId !== id)
      this.sent = this.sent.filter((r) => r.friendshipId !== id)
    }
    this.received = this.received.filter((r) => r.friendshipId !== id)
    return json(route, { success: true, data: { id } })
  }

  async settledLog() {
    await sleep(SETTLE_MS)
    return [...this.log]
  }
}

async function openFriends(page: Page, baseURL = '') {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET must be set to the value used by the web server')
  const value = await encode({ token: { ...USER, sub: USER.id }, secret, salt: COOKIE })
  await page.context().addCookies([{ name: COOKIE, value, url: baseURL }])
  const server = new FakeServer()
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    (route) => server.handle(route),
  )
  page.on('dialog', (dialog) => dialog.accept())
  await page.goto('/friends')
  await expect(item(page, 'An')).toBeVisible({ timeout: 20_000 })
  await sleep(SETTLE_MS)
  server.log = []
  return server
}

const item = (page: Page, name: string) =>
  page.locator('.friend-item').filter({ has: page.getByText(name, { exact: true }) })
const press = (page: Page, name: string, button: string) =>
  item(page, name).getByRole('button', { name: button, exact: true }).click()
const friendsTab = (page: Page) => page.getByRole('tab').nth(0)
const requestsTab = (page: Page) => page.getByRole('tab').nth(1)
const searchTab = (page: Page) => page.getByRole('tab').nth(2)
const emailBox = (page: Page) => page.locator('.social-search input')
const spinner = (page: Page) => page.locator('.social-loading')
const heldCount = (server: FakeServer) => expect.poll(() => server.held.length)

test('AC-01: no action brings the loading screen back while GETs are pending', async ({
  page,
  baseURL,
}) => {
  const server = await openFriends(page, baseURL)
  server.heldPaths = new Set([FRIENDS, REQUESTS])

  await requestsTab(page).click()
  await press(page, 'Dung', 'Chấp nhận')
  await heldCount(server).toBe(1)
  await expect(spinner(page)).toHaveCount(0)

  await press(page, 'Giang', 'Từ chối')
  await expect(item(page, 'Giang')).toHaveCount(0)
  await expect(spinner(page)).toHaveCount(0)

  await press(page, 'Hoa', 'Hủy')
  await expect(item(page, 'Hoa')).toHaveCount(0)
  await expect(spinner(page)).toHaveCount(0)

  await friendsTab(page).click()
  await press(page, 'An', 'Xóa')
  await expect(item(page, 'An')).toHaveCount(0)
  await expect(spinner(page)).toHaveCount(0)

  await searchTab(page).click()
  await emailBox(page).fill('khoa@x.io')
  await emailBox(page).press('Enter')
  await heldCount(server).toBe(2)
  await expect(page.locator('.social-note--ok')).toBeVisible()
  await expect(spinner(page)).toHaveCount(0)
})

test('AC-02: rejecting and cancelling only send DELETE', async ({ page, baseURL }) => {
  const server = await openFriends(page, baseURL)
  await requestsTab(page).click()
  await press(page, 'Dung', 'Từ chối')
  await expect(item(page, 'Dung')).toHaveCount(0)
  await press(page, 'Hoa', 'Hủy')
  await expect(item(page, 'Hoa')).toHaveCount(0)
  await expect(item(page, 'Giang')).toBeVisible()
  await expect(requestsTab(page)).toContainText('(1)')
  expect(await server.settledLog()).toEqual(['DELETE /api/friends/r1', 'DELETE /api/friends/s1'])
})

test('AC-03: removing a friend updates the list and the tab count in place', async ({
  page,
  baseURL,
}) => {
  const server = await openFriends(page, baseURL)
  await expect(friendsTab(page)).toHaveText('Bạn bè (2)')
  await press(page, 'An', 'Xóa')
  await expect(item(page, 'An')).toHaveCount(0)
  await expect(item(page, 'Cu')).toBeVisible()
  await expect(friendsTab(page)).toHaveText('Bạn bè (1)')
  expect(await server.settledLog()).toEqual(['DELETE /api/friends/f1'])
})

test('AC-04: accepting twice in a row ends with the right counts', async ({ page, baseURL }) => {
  const server = await openFriends(page, baseURL)
  server.heldPaths = new Set([FRIENDS])
  await requestsTab(page).click()
  await expect(requestsTab(page)).toContainText('(2)')

  await press(page, 'Dung', 'Chấp nhận')
  await expect(item(page, 'Dung')).toHaveCount(0)
  await expect(requestsTab(page)).toContainText('(1)')
  await heldCount(server).toBe(1)

  await press(page, 'Giang', 'Chấp nhận')
  await expect(item(page, 'Giang')).toHaveCount(0)
  await expect(requestsTab(page)).not.toContainText('(')
  await heldCount(server).toBe(2)

  server.held[1].release()
  await expect(friendsTab(page)).toHaveText('Bạn bè (4)')
  server.held[0].release()
  const log = await server.settledLog()
  await expect(friendsTab(page)).toHaveText('Bạn bè (4)')
  await expect(requestsTab(page)).not.toContainText('(')
  expect(log).toEqual([
    'PUT /api/friends/r1',
    'GET /api/friends',
    'PUT /api/friends/r2',
    'GET /api/friends',
  ])
})

test('AC-05: sending a request keeps the form and the focus', async ({ page, baseURL }) => {
  const server = await openFriends(page, baseURL)
  server.heldPaths = new Set([REQUESTS])
  await searchTab(page).click()
  const input = await emailBox(page).elementHandle()
  await emailBox(page).fill('khoa@x.io')
  await emailBox(page).press('Enter')

  await heldCount(server).toBe(1)
  await expect(page.locator('.social-note[role="status"]')).toBeVisible()
  await expect(emailBox(page)).toBeFocused()
  await expect(emailBox(page)).toHaveValue('')
  expect(await input?.evaluate((el) => el.isConnected)).toBe(true)

  server.held[0].release()
  await requestsTab(page).click()
  await expect(item(page, 'Khoa')).toBeVisible()
  expect(await server.settledLog()).toEqual(['POST /api/friends', 'GET /api/friends/requests'])
})

test('AC-06: a late GET does not bring a removed friend back', async ({ page, baseURL }) => {
  const server = await openFriends(page, baseURL)
  server.heldPaths = new Set([FRIENDS])
  await requestsTab(page).click()
  await press(page, 'Dung', 'Chấp nhận')
  await heldCount(server).toBe(1)

  await friendsTab(page).click()
  await press(page, 'An', 'Xóa')
  await expect(item(page, 'An')).toHaveCount(0)

  server.held[0].release()
  await expect(item(page, 'Dung')).toBeVisible()
  await expect(item(page, 'An')).toHaveCount(0)
  await expect(friendsTab(page)).toHaveText('Bạn bè (2)')
})

test('AC-06: a late GET does not bring a handled request back', async ({ page, baseURL }) => {
  const server = await openFriends(page, baseURL)
  server.heldPaths = new Set([REQUESTS])
  await searchTab(page).click()
  await emailBox(page).fill('khoa@x.io')
  await emailBox(page).press('Enter')
  await heldCount(server).toBe(1)

  await requestsTab(page).click()
  await press(page, 'Dung', 'Từ chối')
  await expect(item(page, 'Dung')).toHaveCount(0)

  server.held[0].release()
  await expect(item(page, 'Khoa')).toBeVisible()
  await expect(item(page, 'Dung')).toHaveCount(0)
  await expect(requestsTab(page)).toContainText('(1)')
})

test('AC-07: a failed action leaves lists, counts and the typed email alone', async ({
  page,
  baseURL,
}) => {
  const server = await openFriends(page, baseURL)
  server.failWrites = true

  await press(page, 'An', 'Xóa')
  await requestsTab(page).click()
  await press(page, 'Dung', 'Chấp nhận')
  await press(page, 'Giang', 'Từ chối')
  await press(page, 'Hoa', 'Hủy')
  expect(await server.settledLog()).toEqual([
    'DELETE /api/friends/f1',
    'PUT /api/friends/r1',
    'DELETE /api/friends/r2',
    'DELETE /api/friends/s1',
  ])
  for (const name of ['Dung', 'Giang', 'Hoa']) await expect(item(page, name)).toBeVisible()
  await expect(requestsTab(page)).toContainText('(2)')
  await expect(friendsTab(page)).toHaveText('Bạn bè (2)')
  await friendsTab(page).click()
  await expect(item(page, 'An')).toBeVisible()

  await searchTab(page).click()
  await emailBox(page).fill('khoa@x.io')
  await emailBox(page).press('Enter')
  await expect(page.locator('.social-note[role="alert"]')).toHaveText('Server says no')
  await expect(emailBox(page)).toHaveValue('khoa@x.io')
})
