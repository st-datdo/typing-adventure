import { expect, test, type BrowserContext, type Page, type Route } from '@playwright/test'
import { encode } from 'next-auth/jwt'

const SECRET = process.env.AUTH_SECRET
const COOKIE = 'authjs.session-token'
const CODE = 'e2e-invite'
const INVITE = `/join/${CODE}`
const PARENT = { id: 'u1', name: 'Lan', avatar: '👩', joined: false }
const KID = { id: 'u2', name: 'An', avatar: '🦊', joined: false }

const json = (route: Route, data: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })

async function addSession(context: BrowserContext, baseURL: string) {
  const value = await encode({
    token: { id: 'u1', sub: 'u1', name: 'Lan', email: 'lan@x.io', parentId: null },
    secret: SECRET as string,
    salt: COOKIE,
  })
  await context.addCookies([{ name: COOKIE, value, url: baseURL, httpOnly: true, sameSite: 'Lax' }])
}

async function mockApi(page: Page, baseURL: string, signedIn = false) {
  const joins: unknown[] = []
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const { pathname } = new URL(route.request().url())
      switch (pathname) {
        case '/api/auth/providers':
          return json(route, { credentials: { id: 'credentials', type: 'credentials' } })
        case '/api/auth/csrf':
          return json(route, { csrfToken: 'x' })
        case '/api/auth/register':
          return json(route, { success: true, data: { id: 'u1' } })
        case '/api/auth/callback/credentials':
          await addSession(page.context(), baseURL)
          signedIn = true
          return json(route, { url: baseURL })
        case '/api/auth/session':
          return json(
            route,
            signedIn
              ? {
                  user: { id: 'u1', name: 'Lan', email: 'lan@x.io', parentId: null },
                  expires: '2099-01-01T00:00:00.000Z',
                }
              : null,
          )
        case `/api/classrooms/join/${CODE}`:
          if (route.request().method() === 'POST') {
            joins.push(route.request().postDataJSON())
            return json(route, { success: true, data: { joined: true, alreadyMember: false } })
          }
          return json(route, { success: true, data: { name: 'Lớp 3A', profiles: [PARENT, KID] } })
        case '/api/classrooms/join/missing':
          return json(route, { success: false, error: 'invite_not_found' }, 404)
        default:
          return json(route, { success: false, error: 'not mocked' }, 503)
      }
    },
  )
  return { joins }
}

const confirm = (page: Page) => page.getByRole('button', { name: 'Vào lớp', exact: true })

async function fillLogin(page: Page) {
  await page.locator('input[type="email"]').fill('lan@x.io')
  await page.locator('input[type="password"]').fill('secret1')
  await page.locator('form button[type="submit"]').click()
}

test('AC-04: a guest is redirected to /login with callbackUrl', async ({ request, baseURL }) => {
  const res = await request.get(INVITE, { maxRedirects: 0 })
  expect([302, 307]).toContain(res.status())
  const location = new URL(res.headers()['location'], baseURL)
  expect(location.pathname).toBe('/login')
  const callbackUrl = location.searchParams.get('callbackUrl')
  expect(new URL(callbackUrl as string, baseURL).pathname).toBe(INVITE)
})

test.describe('with a session secret', () => {
  test.skip(!SECRET, 'AUTH_SECRET must be set for both the test and the server')

  test('AC-04: login returns to the invite', async ({ page, baseURL }) => {
    await mockApi(page, baseURL as string)
    await page.goto(INVITE)
    await expect(page).toHaveURL(/\/login\?callbackUrl=/)
    await fillLogin(page)
    await expect(page).toHaveURL(`${baseURL}${INVITE}`)
    await expect(page.getByText('Lớp 3A')).toBeVisible()
  })

  test('AC-04: register returns to the invite', async ({ page, baseURL }) => {
    await mockApi(page, baseURL as string)
    await page.goto(INVITE)
    await page.locator('a[href^="/register"]').click()
    await expect(page).toHaveURL(/\/register\?callbackUrl=/)
    await page.locator('input[type="text"]').fill('Lan')
    await fillLogin(page)
    await expect(page).toHaveURL(`${baseURL}${INVITE}`)
    await expect(page.getByText('Lớp 3A')).toBeVisible()
  })

  test('AC-04: login without callbackUrl goes home', async ({ page, baseURL }) => {
    await mockApi(page, baseURL as string)
    await page.goto('/login')
    await fillLogin(page)
    await expect(page).toHaveURL(`${baseURL}/`)
  })

  test('AC-01: a parent has to choose before joining', async ({ page, context, baseURL }) => {
    await addSession(context, baseURL as string)
    const api = await mockApi(page, baseURL as string, true)
    await page.goto(INVITE)
    await expect(confirm(page)).toBeDisabled()
    await page.getByRole('button', { name: /An/ }).click()
    await confirm(page).click()
    await expect(page.getByRole('status')).toContainText('An')
    expect(api.joins).toEqual([{ userId: KID.id }])
  })

  test('AC-07: a wrong code shows a friendly message', async ({ page, context, baseURL }) => {
    await addSession(context, baseURL as string)
    await mockApi(page, baseURL as string, true)
    await page.goto('/join/missing')
    await expect(page.locator('.auth-error')).toBeVisible()
    await expect(page.getByText('invite_not_found')).toHaveCount(0)
  })

  test('AC-03: the classroom page survives students without email or name', async ({
    page,
    context,
    baseURL,
  }) => {
    await addSession(context, baseURL as string)
    await mockApi(page, baseURL as string, true)
    const student = {
      email: null,
      joinedAt: '2026-12-25T00:00:00.000Z',
      totalGames: 0,
      bestWpm: {},
      lastPlayDate: null,
      recentSessions: [],
    }
    await page.route('**/api/users/me', (route) =>
      json(route, { success: true, data: { id: 'u1', role: 'ADMIN', records: null } }),
    )
    await page.route('**/api/admin/classrooms/c1', (route) =>
      json(route, {
        success: true,
        data: {
          id: 'c1',
          name: 'Lớp 3A',
          description: null,
          inviteCode: CODE,
          minAccuracy: 0,
          students: [
            { ...student, userId: 'u2', name: 'An', avatar: '🦊' },
            { ...student, userId: 'u3', name: null, avatar: '🐶' },
          ],
          assignments: [],
          classStats: { avgWpm: 0, avgAccuracy: 0, topMistakes: [] },
        },
      }),
    )
    await page.goto('/admin/classroom/c1')
    await expect(page.locator('.student-name')).toHaveText(['An', 'Unknown'])
    await expect(page.locator('.student-email')).toHaveCount(0)
    await page.getByRole('button', { name: /Statistics/ }).click()
    await expect(page.locator('.top-pack-name')).toHaveText(['🦊 An', '🐶 Unknown'])
  })
})
