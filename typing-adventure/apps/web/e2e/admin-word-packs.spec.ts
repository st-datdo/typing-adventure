import { expect, test, type Page, type Route } from '@playwright/test'
import { encode } from 'next-auth/jwt'

const COOKIE = 'authjs.session-token'
const USER = { id: 'u1', name: 'An', email: 'an@x.io', parentId: null }
const REJECTED = '1 word(s) rejected by moderation'
const DELETE_FAILED = 'Failed to delete word pack'

const PACK = {
  id: 'p1',
  name: 'Farm',
  description: 'Farm animals',
  language: 'en',
  level: 'easy',
  category: 'animals',
  isDefault: false,
  words: ['cow', 'pig'],
  wordCount: 2,
  createdAt: '2026-01-01T00:00:00.000Z',
}

interface Reply {
  status: number
  body: unknown
  delay?: number
}

const success: Reply = { status: 200, body: { success: true, data: { id: 'p1' } } }
const failure = (error: string, status = 400, delay = 0): Reply => ({
  status,
  body: { success: false, error },
  delay,
})

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })

async function mockApi(page: Page, replies: Reply[]) {
  const writes: { method: string; path: string; body: unknown }[] = []
  const state = { lists: 0, packs: [PACK] }
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const request = route.request()
      const path = new URL(request.url()).pathname
      const method = request.method()
      if (path === '/api/auth/session') {
        return json(route, { user: USER, expires: '2099-01-01T00:00:00.000Z' })
      }
      if (path === '/api/users/me') {
        return json(route, { success: true, data: { id: 'u1', role: 'ADMIN', records: null } })
      }
      if (!path.startsWith('/api/wordpacks')) {
        return json(route, { success: false, error: 'not mocked' }, 503)
      }
      if (method === 'GET') {
        state.lists += 1
        const meta = { total: state.packs.length, page: 1, limit: 20 }
        return json(route, { success: true, data: state.packs, meta })
      }
      writes.push({ method, path, body: request.postDataJSON() })
      const reply = replies.shift() ?? failure('unexpected request', 500)
      if (reply.delay) await new Promise((resolve) => setTimeout(resolve, reply.delay))
      if (method === 'DELETE' && reply.status === 200) state.packs = []
      return json(route, reply.body, reply.status)
    },
  )
  return { state, writes }
}

const modal = (page: Page) => page.locator('.admin-modal')
const formAlert = (page: Page) => modal(page).getByRole('alert')
const pageAlert = (page: Page) => page.locator('.admin-main').getByRole('alert')
const nameInput = (page: Page) => modal(page).getByPlaceholder('e.g., Animals')
const descriptionInput = (page: Page) => modal(page).getByPlaceholder('Optional description')
const categoryInput = (page: Page) => modal(page).getByPlaceholder('e.g., animals, food')
const wordsInput = (page: Page) => modal(page).getByPlaceholder('cat, dog, fish, bird...')
const button = (page: Page, name: string) => modal(page).getByRole('button', { name })
const packRow = (page: Page) => page.getByRole('row', { name: /Farm/ })

async function open(page: Page, replies: Reply[]) {
  const api = await mockApi(page, replies)
  await page.goto('/admin/words')
  await expect(packRow(page)).toBeVisible({ timeout: 20_000 })
  await page.waitForLoadState('networkidle')
  return api
}

async function fillNew(page: Page, words: string) {
  await page.getByRole('button', { name: '+ New Pack' }).click()
  await nameInput(page).fill('Pets')
  await descriptionInput(page).fill('House pets')
  await categoryInput(page).fill('pets')
  await wordsInput(page).fill(words)
}

test.beforeEach(async ({ context, baseURL }) => {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET must be set to the value used by the web server')
  const value = await encode({ token: { ...USER, sub: USER.id }, secret, salt: COOKIE })
  await context.addCookies([
    { name: COOKIE, value, url: baseURL as string, httpOnly: true, sameSite: 'Lax' },
  ])
})

test('AC-01 AC-02 AC-03: a rejected create keeps the form, a later success closes it', async ({
  page,
}) => {
  const { state } = await open(page, [failure(REJECTED), success])
  const lists = state.lists
  await fillNew(page, 'cat, dog1')
  await button(page, 'Create Pack').click()

  await expect(formAlert(page)).toContainText(REJECTED)
  await expect(formAlert(page)).toContainText('dog1')
  await expect(formAlert(page)).not.toContainText('cat')
  await expect(nameInput(page)).toHaveValue('Pets')
  await expect(descriptionInput(page)).toHaveValue('House pets')
  await expect(categoryInput(page)).toHaveValue('pets')
  await expect(wordsInput(page)).toHaveValue('cat, dog1')
  await page.waitForTimeout(500)
  expect(state.lists).toBe(lists)

  await wordsInput(page).fill('cat, dog')
  await button(page, 'Create Pack').click()
  await expect(modal(page)).toHaveCount(0)
  await expect.poll(() => state.lists).toBe(lists + 1)
})

test('AC-01 AC-05: a rejected edit keeps the form and cleared fields are sent as null', async ({
  page,
}) => {
  const { state, writes } = await open(page, [failure(REJECTED), success])
  const lists = state.lists
  await packRow(page).getByRole('button', { name: '✏️' }).click()
  await expect(wordsInput(page)).toHaveValue('cow, pig')
  await descriptionInput(page).fill('')
  await categoryInput(page).fill('')
  await wordsInput(page).fill('cow, pig2')
  await button(page, 'Save Changes').click()

  await expect(formAlert(page)).toContainText(REJECTED)
  await expect(nameInput(page)).toHaveValue('Farm')
  await expect(wordsInput(page)).toHaveValue('cow, pig2')
  await page.waitForTimeout(500)
  expect(state.lists).toBe(lists)

  await wordsInput(page).fill('cow, pig')
  await button(page, 'Save Changes').click()
  await expect(modal(page)).toHaveCount(0)
  await expect.poll(() => state.lists).toBe(lists + 1)
  expect(writes[1]).toMatchObject({
    method: 'PUT',
    path: '/api/wordpacks/p1',
    body: { description: null, category: null, words: ['cow', 'pig'] },
  })
})

test('AC-04: a failed delete is reported and a later success clears it', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept())
  const { state } = await open(page, [failure(DELETE_FAILED, 500), success])
  const lists = state.lists
  const remove = packRow(page).getByRole('button', { name: '🗑️' })

  await remove.click()
  await expect(pageAlert(page)).toContainText(DELETE_FAILED)
  await expect(packRow(page)).toBeVisible()
  expect(state.lists).toBe(lists)

  await remove.click()
  await expect(packRow(page)).toHaveCount(0)
  await expect(pageAlert(page)).toHaveCount(0)
  await expect.poll(() => state.lists).toBe(lists + 1)
})

test('AC-07: the form cannot be closed while saving', async ({ page }) => {
  await open(page, [failure(REJECTED, 400, 2000)])
  await fillNew(page, 'cat, dog1')
  await button(page, 'Create Pack').click()
  await expect(button(page, 'Saving...')).toBeVisible()

  await page.locator('.admin-modal-overlay').click({ position: { x: 5, y: 5 } })
  await button(page, 'Cancel').click({ force: true })
  await expect(button(page, 'Saving...')).toBeVisible()

  await expect(formAlert(page)).toContainText(REJECTED)
  await expect(wordsInput(page)).toHaveValue('cat, dog1')
  await button(page, 'Cancel').click()
  await expect(modal(page)).toHaveCount(0)
})
