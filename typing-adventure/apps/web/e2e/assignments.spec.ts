import { expect, test, type Page, type Route } from '@playwright/test'
import { encode } from 'next-auth/jwt'
import { readSettings, seedSettings, textToType } from './helpers/kr'

const ZERO = { easy: 0, medium: 0, hard: 0 }
const TOP_ROW = /^[qwertyuiop\s]+$/
const PACK_WORDS = ['zzz', 'xxx']
const PACK = { id: 'p1', name: 'Pack', level: 'easy', category: null, isDefault: false }
const USER = { id: 'u1', name: 'Bin', email: 'bin@x.io', parentId: null }
const SAVE_FAILED = 'Failed to create assignment'

const assignment = (over: Record<string, unknown>) => ({
  id: 'a1',
  title: 'Homework',
  gameMode: 'classic',
  level: 'easy',
  lessonIndex: null,
  deadline: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  classroomName: '3A',
  ...over,
})

const LESSON = assignment({
  id: 'a1',
  title: 'Top row',
  gameMode: 'lesson',
  level: 'hard',
  lessonIndex: 1,
})
const LATE = assignment({ id: 'a2', title: 'Late one', deadline: '2020-01-01T00:00:00.000Z' })
const RACE = assignment({ id: 'a3', title: 'Race', gameMode: 'timeAttack' })

const json = (route: Route, data: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })

async function mockApi(page: Page, signedIn: boolean) {
  const calls: string[] = []
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/api/auth/session') {
        return json(route, signedIn ? { user: USER, expires: '2099-01-01T00:00:00.000Z' } : null)
      }
      if (pathname === '/api/assignments') {
        calls.push(pathname)
        const data = [LESSON, LATE, RACE]
        return json(route, { success: true, data, meta: { total: 3, page: 1, limit: 100 } })
      }
      if (pathname === '/api/wordpacks') {
        return json(route, { success: true, data: [{ ...PACK, wordCount: PACK_WORDS.length }] })
      }
      if (pathname === '/api/wordpacks/p1') {
        return json(route, { success: true, data: { ...PACK, words: PACK_WORDS } })
      }
      if (pathname === '/api/sessions/stats') {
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
      if (pathname === '/api/sessions') return json(route, { success: true, data: [] })
      return json(route, { success: false, error: 'not mocked' }, 503)
    },
  )
  return calls
}

async function openMenu(page: Page, ageGroup = 'big') {
  await seedSettings(page, { ageGroup, lang: 'vi', soundEnabled: false, postureSeen: true })
  const session = page.waitForResponse('**/api/auth/session')
  await page.goto('/')
  await session
  await page.locator('.word-display .char').first().waitFor()
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.locator('.side-nav--open')).toBeVisible()
}

const card = (page: Page, title: string) => page.locator('.assign-item', { hasText: title })

test('AC-05 a guest sees no assignments and asks for none', async ({ page }) => {
  const calls = await mockApi(page, false)
  await openMenu(page)
  await expect(page.locator('#nav-pack')).toBeVisible()
  await page.waitForTimeout(300)
  await expect(page.locator('.assign-item')).toHaveCount(0)
  expect(calls).toEqual([])
})

test('AC-05 a student sees every assignment and which one is late', async ({ page }) => {
  await mockApi(page, true)
  await openMenu(page)
  await expect(page.locator('.assign-item')).toHaveCount(3)
  await expect(card(page, 'Late one')).toContainText('Quá hạn')
  await expect(card(page, 'Late one')).toContainText('Hạn: 01/01/2020')
  await expect(card(page, 'Top row')).not.toContainText('Quá hạn')
  await expect(card(page, 'Top row')).toContainText('Khó')
})

test('AC-06 a lesson opens with its own lesson and level', async ({ page }) => {
  await mockApi(page, true)
  await openMenu(page)
  await card(page, 'Top row').click()
  await expect(page.locator('.side-nav--open')).toHaveCount(0)
  await expect(page.locator('.lesson-intro')).toContainText('Top Row')
  expect(await textToType(page)).toMatch(TOP_ROW)
  await expect.poll(async () => (await readSettings(page)).level).toBe('hard')
})

test('AC-06 a classic assignment ignores the selected word pack', async ({ page }) => {
  await mockApi(page, true)
  await openMenu(page)
  await page.locator('#nav-pack').selectOption('p1')
  await expect.poll(() => textToType(page)).toMatch(/^[zx\s]+$/)
  await card(page, 'Late one').click()
  await expect(page.locator('.side-nav--open')).toHaveCount(0)
  expect(await textToType(page)).not.toMatch(/^[zx\s]+$/)
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.locator('#nav-pack')).toHaveValue('default')
})

test('AC-06 a kid cannot open a time attack assignment', async ({ page }) => {
  await mockApi(page, true)
  await openMenu(page, 'kid')
  await expect(card(page, 'Race')).toBeDisabled()
  await expect(card(page, 'Top row')).toBeEnabled()
})

test('AC-04 a failed save keeps the form and says so', async ({ page, context, baseURL }) => {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET must be set to the value used by the web server')
  const salt = 'authjs.session-token'
  const value = await encode({ token: { ...USER, sub: USER.id }, secret, salt })
  await context.addCookies([{ name: salt, value, url: baseURL! }])
  await seedSettings(page, { lang: 'en' })
  const writes: unknown[] = []
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/api/auth/session') {
        return json(route, { user: USER, expires: '2099-01-01T00:00:00.000Z' })
      }
      if (pathname === '/api/users/me') {
        return json(route, { success: true, data: { id: 'u1', role: 'ADMIN', records: null } })
      }
      if (pathname === '/api/admin/classrooms/c1/assignments') {
        writes.push(route.request().postDataJSON())
        return json(route, { success: false, error: SAVE_FAILED }, 500)
      }
      if (pathname === '/api/admin/classrooms/c1') {
        return json(route, {
          success: true,
          data: {
            id: 'c1',
            name: '3A',
            description: null,
            inviteCode: 'x',
            minAccuracy: 0,
            students: [],
            assignments: [],
            classStats: { avgWpm: 0, avgAccuracy: 0, topMistakes: [] },
          },
        })
      }
      return json(route, { success: false, error: 'not mocked' }, 503)
    },
  )
  await page.goto('/admin/classroom/c1')
  await page.getByRole('button', { name: /Assignments/ }).click()
  await page.getByRole('button', { name: '+ New Assignment' }).click()
  await page.getByLabel('Assignment name').fill('Homework')
  await page.getByLabel('Game mode').selectOption('lesson')
  await page.getByLabel('Lesson', { exact: true }).selectOption('7')
  await page.getByRole('button', { name: 'Assign', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: SAVE_FAILED })).toBeVisible()
  await expect(page.getByLabel('Assignment name')).toHaveValue('Homework')
  await expect(page.getByLabel('Lesson', { exact: true })).toHaveValue('7')
  expect(writes).toEqual([{ title: 'Homework', gameMode: 'lesson', level: 'easy', lessonIndex: 7 }])
})
