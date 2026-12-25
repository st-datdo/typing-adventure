import { expect, test, type Page, type Route } from '@playwright/test'
import { encode } from 'next-auth/jwt'

const COOKIE = 'authjs.session-token'
const USER = { id: 'u1', name: 'Bin', email: 'bin@x.io' }
const LEAK = '@leak.example'

const LABELS = {
  vi: { player: 'Người chơi', accept: 'Chấp nhận', reject: 'Từ chối', cancel: 'Hủy' },
  en: { player: 'Player', accept: 'Accept', reject: 'Reject', cancel: 'Cancel' },
} as const
type Lang = keyof typeof LABELS

const requestRow = (friendshipId: string, name: string | null, type: 'received' | 'sent') => ({
  friendshipId,
  type,
  user: { id: `user-${friendshipId}`, name, avatar: '🐼', email: `${friendshipId}${LEAK}` },
  createdAt: '2026-01-01T00:00:00.000Z',
})

const REQUESTS = {
  received: [
    requestRow('r1', 'Dung', 'received'),
    requestRow('r2', null, 'received'),
    requestRow('r3', '  ', 'received'),
  ],
  sent: [
    requestRow('s1', 'Hoa', 'sent'),
    requestRow('s2', null, 'sent'),
    requestRow('s3', '', 'sent'),
  ],
}

const json = (route: Route, data: unknown) =>
  route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) })

async function openRequests(page: Page, lang: Lang, baseURL = '') {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET must be set to the value used by the web server')
  const value = await encode({ token: { ...USER, sub: USER.id }, secret, salt: COOKIE })
  await page.context().addCookies([{ name: COOKIE, value, url: baseURL }])
  await page.addInitScript((chosen) => {
    localStorage.setItem(
      'typingAdventure_settings',
      JSON.stringify({ state: { lang: chosen }, version: 1 }),
    )
  }, lang)
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    (route) => {
      const path = new URL(route.request().url()).pathname
      if (path === '/api/auth/session') {
        return json(route, { user: USER, expires: '2099-01-01T00:00:00.000Z' })
      }
      if (path === '/api/friends/requests') return json(route, { success: true, data: REQUESTS })
      if (path === '/api/friends') return json(route, { success: true, data: [] })
      return json(route, { success: true, data: {} })
    },
  )
  await page.goto('/friends')
  await page.getByRole('tab').nth(1).click()
  await expect(page.locator('.friend-item')).toHaveCount(6, { timeout: 20_000 })
}

for (const lang of ['vi', 'en'] as const) {
  const { player, accept, reject, cancel } = LABELS[lang]

  test(`AC-03: requests show the name or the player label (${lang})`, async ({ page, baseURL }) => {
    await openRequests(page, lang, baseURL)
    await expect(page.locator('.friend-name')).toHaveText([
      'Dung',
      player,
      player,
      'Hoa',
      player,
      player,
    ])
  })

  test(`AC-04: requests never print an email (${lang})`, async ({ page, baseURL }) => {
    await openRequests(page, lang, baseURL)
    expect(await page.content()).not.toContain(LEAK)

    const received = page.locator('section').nth(0)
    const sent = page.locator('section').nth(1)
    await expect(received.locator('.friend-meta')).toHaveCount(0)
    await expect(sent.locator('.friend-meta')).toHaveCount(3)
    for (const meta of await page.locator('.friend-meta').all()) await expect(meta).not.toBeEmpty()

    await expect(received.getByRole('button', { name: accept, exact: true })).toHaveCount(3)
    await expect(received.getByRole('button', { name: reject, exact: true })).toHaveCount(3)
    await expect(sent.getByRole('button', { name: cancel, exact: true })).toHaveCount(3)
    for (const button of await page.locator('.friend-actions button').all()) {
      await expect(button).toBeVisible()
    }
  })
}
