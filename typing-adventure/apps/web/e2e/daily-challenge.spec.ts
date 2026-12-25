import { expect, test, type Page, type Route } from '@playwright/test'
import { getDailyText } from '@typing-adventure/game-engine'
import { noHorizontalScroll, seedSettings, typeText } from './helpers/kr'

const DAY = '2026-12-11'
const TEXT = getDailyText(DAY)
const TICKET = 'payload.signature'
const RESULT = { dayKey: DAY, wpm: 31, accuracy: 97, score: 4321, timeSeconds: 33.3 }
const PLAYED = { status: 409, body: { success: false, error: 'Already played today' } }
const BROKEN = { status: 500, body: { success: false, error: 'Failed to save daily result' } }
const BOARD = '/api/daily-challenge/leaderboard'

interface Reply {
  status: number
  body: unknown
}

interface MockOptions {
  loggedIn?: boolean
  start?: Reply
  submits?: Reply[]
  meOutside?: boolean
}

const okReply = (data: unknown): Reply => ({ status: 200, body: { success: true, data } })

const row = (rank: number, name: string, isMe = false) => ({
  rank,
  name,
  avatar: '🦊',
  score: 1000 - rank,
  wpm: 40,
  accuracy: 98,
  days: 1,
  isMe,
})

async function mockApi(page: Page, options: MockOptions = {}) {
  const { loggedIn = true, meOutside = false } = options
  const start = options.start ?? okReply({ dayKey: DAY, ticket: TICKET })
  const submits = [...(options.submits ?? [okReply(RESULT)])]
  const calls = { daily: [] as string[], bodies: [] as unknown[], boards: [] as string[] }
  const send = (route: Route, { status, body }: Reply) =>
    route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })

  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const req = route.request()
      const url = new URL(req.url())
      if (url.pathname === '/api/auth/session') {
        const user = { id: 'u1', name: 'Bin', email: 'bin@x.io' }
        const session = loggedIn ? { user, expires: '2099-01-01T00:00:00.000Z' } : null
        return send(route, { status: 200, body: session })
      }
      if (!url.pathname.startsWith('/api/daily-challenge')) {
        return send(route, { status: 503, body: { success: false, error: 'not mocked' } })
      }
      calls.daily.push(`${req.method()} ${url.pathname}`)
      if (url.pathname === BOARD) {
        const period = url.searchParams.get('period')
        const scope = url.searchParams.get('scope')
        calls.boards.push(`${period} ${scope}`)
        const me = row(meOutside ? 57 : 2, 'Bin', true)
        const top = row(1, `${period}-${scope}`)
        const entries = meOutside ? [top] : [top, me]
        return send(route, okReply({ dayKey: DAY, period, entries, me }))
      }
      if (url.pathname === '/api/daily-challenge/start') return send(route, start)
      calls.bodies.push(req.postDataJSON())
      return send(route, submits.shift() ?? BROKEN)
    },
  )
  return calls
}

const startButton = (page: Page) => page.getByRole('button', { name: 'Bắt đầu', exact: true })
const input = (page: Page) => page.locator('.hidden-input')
const board = (page: Page) => page.locator('.daily-board')

async function open(page: Page, state: Record<string, unknown> = {}) {
  await seedSettings(page, { ageGroup: 'big', lang: 'vi', soundEnabled: false, ...state })
  await page.goto('/daily')
}

async function startRun(page: Page) {
  await startButton(page).click()
  await expect(input(page)).toBeFocused()
}

test.describe('daily challenge', () => {
  test('DCU-04 plays today text and shows the score from the server', async ({ page }) => {
    const calls = await mockApi(page)
    await open(page)
    await startRun(page)
    const typed = `!${TEXT}`
    await typeText(page, typed)

    await expect(page.locator('.daily-result')).toContainText(RESULT.score.toLocaleString())
    await page.waitForTimeout(300)
    expect(calls.bodies).toHaveLength(1)
    const body = calls.bodies[0] as { ticket: string; keys: { k: string; t: number }[] }
    expect(body.ticket).toBe(TICKET)
    expect(body.keys.map((e) => e.k).join('')).toBe(typed)
    expect(body.keys.every((e, i) => i === 0 || e.t >= body.keys[i - 1].t)).toBe(true)
    await expect(board(page)).toBeVisible()
  })

  test('DCU-04 sends the same run again after a server error', async ({ page }) => {
    const calls = await mockApi(page, { submits: [BROKEN, okReply(RESULT)] })
    await open(page)
    await startRun(page)
    await typeText(page, TEXT)
    await page.getByRole('button', { name: 'Nộp lại' }).click()
    await expect(page.locator('.daily-result')).toContainText(RESULT.score.toLocaleString())
    expect(calls.bodies).toHaveLength(2)
    expect(calls.bodies[1]).toEqual(calls.bodies[0])
  })

  test('DCU-05 409 from start says today is already played', async ({ page }) => {
    await mockApi(page, { start: PLAYED })
    await open(page)
    await startButton(page).click()
    await expect(page.locator('.daily-played')).toBeVisible()
    await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0)
    await expect(startButton(page)).toHaveCount(0)
    await expect(input(page)).toHaveCount(0)
    await expect(board(page).locator('.lb-row')).toHaveCount(2)
  })

  test('DCU-05 409 from submit says today is already played', async ({ page }) => {
    await mockApi(page, { submits: [PLAYED] })
    await open(page)
    await startRun(page)
    await typeText(page, TEXT)
    await expect(page.locator('.daily-played')).toBeVisible()
    await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Nộp lại' })).toHaveCount(0)
    await expect(input(page)).toHaveCount(0)
    await expect(board(page).locator('.lb-row')).toHaveCount(2)
  })

  test('DCU-06 tabs load the matching board', async ({ page }) => {
    const calls = await mockApi(page)
    await open(page)
    await expect(board(page)).toContainText('day-global')
    await page.getByRole('tab', { name: 'Tuần này' }).click()
    await expect(board(page)).toContainText('week-global')
    await page.getByRole('tab', { name: 'Bạn bè' }).click()
    await expect(board(page)).toContainText('week-friends')
    await page.getByRole('tab', { name: 'Hôm nay' }).click()
    await expect(board(page)).toContainText('day-friends')
    await page.getByRole('tab', { name: 'Toàn cầu' }).click()
    await expect(board(page)).toContainText('day-global')
    expect([...new Set(calls.boards)]).toEqual([
      'day global',
      'week global',
      'week friends',
      'day friends',
    ])
    await expect(board(page).locator('.lb-row--me')).toHaveCount(1)
  })

  test('DCU-06 my row shows below the list when I am outside it', async ({ page }) => {
    await mockApi(page, { meOutside: true })
    await page.setViewportSize({ width: 375, height: 667 })
    await open(page)
    await expect(board(page).locator('.lb-row--me')).toHaveCount(1)
    await expect(board(page).locator('.lb-row').last()).toContainText('57')
    const mine = board(page).locator('.lb-row--me')
    await expect(mine.locator('.lb-score')).toBeVisible()
    await expect(mine.locator('.lb-score')).toHaveText('943')
    await expect(board(page).locator('.lb-head > :nth-child(5)')).toBeVisible()
    await expect(mine.locator('.lb-accuracy')).toBeHidden()
    expect(await noHorizontalScroll(page)).toBe(true)
  })

  test('DCU-07 big opens the page from the menu', async ({ page }) => {
    await mockApi(page)
    await seedSettings(page, { ageGroup: 'big', lang: 'vi', postureSeen: true })
    await page.goto('/')
    await page.locator('.word-display .char').first().waitFor()
    await page.getByRole('button', { name: 'Menu' }).click()
    await page.locator('.side-nav a[href="/daily"]').click()
    await expect(startButton(page)).toBeVisible()
  })

  test('DCU-07 kid has no link and cannot use the page', async ({ page }) => {
    const calls = await mockApi(page)
    await seedSettings(page, { ageGroup: 'kid', lang: 'vi', postureSeen: true })
    await page.goto('/')
    await page.locator('.word-display .char').first().waitFor()
    await page.getByRole('button', { name: 'Menu' }).click()
    await expect(page.locator('.side-nav--open')).toBeVisible()
    await expect(page.locator('.side-nav a[href="/daily"]')).toHaveCount(0)
    await page.goto('/daily')
    await expect(page.getByText('Thử thách hằng ngày dành cho nhóm tuổi lớn.')).toBeVisible()
    await page.waitForTimeout(500)
    expect(calls.daily).toEqual([])
  })

  test('DCU-07 guest is asked to sign in, in English', async ({ page }) => {
    const calls = await mockApi(page, { loggedIn: false })
    await open(page, { lang: 'en' })
    await expect(page.getByText('Sign in to play the daily challenge.')).toBeVisible()
    await expect(page.locator('a[href="/login?callbackUrl=%2Fdaily"]')).toBeVisible()
    await page.waitForTimeout(500)
    expect(calls.daily).toEqual([])
  })
})
