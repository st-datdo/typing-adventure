import { expect, test, type Page, type Route } from '@playwright/test'
import { t } from '@typing-adventure/i18n'
import { seedSettings } from './helpers/kr'

const TYPING_TEST_KEY = 'typingAdventure_typingTest'
const CERTIFICATE_URL = '/typing-test/certificate?level=easy'
const BEST_A = { tier: 'gold', netWpm: 37, accuracy: 98, date: '2026-12-20' }
const CHILD_A = { id: 'child-a', name: 'An', avatar: '🐱' }
const CHILD_B = { id: 'child-b', name: 'Bin', avatar: '🐶' }

const json = (route: Route, data: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })

async function mockApi(page: Page) {
  let current = CHILD_A
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const request = route.request()
      const { origin, pathname } = new URL(request.url())
      switch (`${request.method()} ${pathname}`) {
        case 'GET /api/auth/session':
          return json(route, {
            user: { id: current.id, name: current.name, parentId: 'parent-1' },
            expires: '2099-01-01T00:00:00.000Z',
          })
        case 'GET /api/auth/providers':
          return json(route, {
            'child-pin': {
              id: 'child-pin',
              name: 'child-pin',
              type: 'credentials',
              signinUrl: `${origin}/api/auth/signin/child-pin`,
              callbackUrl: `${origin}/api/auth/callback/child-pin`,
            },
          })
        case 'GET /api/auth/csrf':
          return json(route, { csrfToken: 'csrf' })
        case 'POST /api/auth/callback/child-pin': {
          const childId = new URLSearchParams(request.postData() ?? '').get('childId')
          if (childId === CHILD_B.id) current = CHILD_B
          return json(route, { url: `${origin}/who` })
        }
        case 'GET /api/children':
          return json(route, { success: true, data: [CHILD_A, CHILD_B] })
        default:
          return json(route, { success: false, error: 'not mocked' }, 503)
      }
    },
  )
}

async function seedBests(page: Page) {
  await page.addInitScript(
    ([key, best]) => {
      if (sessionStorage.getItem('__bests_seeded') === '1') return
      sessionStorage.setItem('__bests_seeded', '1')
      localStorage.setItem(
        key as string,
        JSON.stringify({ state: { bests: { easy: best } }, version: 0 }),
      )
    },
    [TYPING_TEST_KEY, BEST_A] as const,
  )
}

const netWpm = (page: Page) => page.locator('.certificate [data-field="netWpm"]')

test.beforeEach(async ({ page }) => {
  await mockApi(page)
  await seedSettings(page, {
    ageGroup: 'big',
    lang: 'vi',
    soundEnabled: false,
    postureSeen: true,
    playerName: CHILD_A.name,
    playerAvatar: CHILD_A.avatar,
  })
  await seedBests(page)
  await page.goto(CERTIFICATE_URL)
  await expect(netWpm(page)).toHaveText(String(BEST_A.netWpm))
})

test('AC-04 the next child does not see the certificate of the previous child', async ({
  page,
}) => {
  await page.goto('/who')
  await page.locator('.who-tile', { hasText: CHILD_B.name }).click()
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: t('vi', 'pinAnimal0'), exact: true }).click()
  }
  await page.waitForURL((url) => url.pathname === '/')

  await page.goto(CERTIFICATE_URL)

  await expect(page.locator('.certificate-empty')).toHaveText(t('vi', 'ttNoCert'))
  await expect(page.locator('.certificate')).toHaveCount(0)
  await expect(page.locator('.certificate-print')).toHaveCount(0)
  await expect(netWpm(page)).toHaveCount(0)
})

test('AC-05 the certificate survives a reload for the same child', async ({ page }) => {
  await page.reload()

  await expect(netWpm(page)).toHaveText(String(BEST_A.netWpm))
  await expect(page.locator('.certificate-print')).toBeVisible()
})
