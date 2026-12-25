import { expect, test, type Page, type Route } from '@playwright/test'
import { encode } from 'next-auth/jwt'
import { io, type Socket } from 'socket.io-client'
import type { ClientToServerEvents, ServerToClientEvents } from '../src/lib/multiplayer/types'
import { seedSettings } from './helpers/kr'

const COOKIE = 'authjs.session-token'
const RIVAL_NAME = 'Rival'
const PROGRESS_GAP_MS = 300
const FLASH_SETTLE_MS = 500
const COUNTED = ['WordDisplay', 'Keyboard', 'RaceTrack'] as const

type RenderCounts = Record<(typeof COUNTED)[number], number>
type RivalSocket = Socket<ServerToClientEvents, ClientToServerEvents>

interface Race {
  rival: RivalSocket
  roomId: string
  text: string
}

interface RenderWindow {
  __renders: { counts: RenderCounts; reset: () => void }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const json = (route: Route, data: unknown) =>
  route
    .fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) })
    .catch(() => undefined)

function installRenderCounter(names: readonly string[]) {
  interface Fiber {
    type: unknown
    flags: number
    child: Fiber | null
    sibling: Fiber | null
    alternate: Fiber | null
  }
  const PERFORMED_WORK = 1
  const counts: Record<string, number> = {}
  const reset = () => names.forEach((name) => (counts[name] = 0))
  reset()

  const visit = (fiber: Fiber, previous: Fiber | null) => {
    const name = typeof fiber.type === 'function' ? fiber.type.name : ''
    if (names.includes(name) && (!previous || fiber.flags & PERFORMED_WORK)) counts[name]++
    if (previous && previous.child === fiber.child) return
    for (let child = fiber.child; child; child = child.sibling) {
      visit(child, previous ? child.alternate : null)
    }
  }

  const renderers = new Map<number, unknown>()
  Object.assign(window, {
    __renders: { counts, reset },
    __REACT_DEVTOOLS_GLOBAL_HOOK__: {
      renderers,
      supportsFiber: true,
      inject: (renderer: unknown) => {
        renderers.set(renderers.size + 1, renderer)
        return renderers.size
      },
      checkDCE: () => {},
      onScheduleFiberRoot: () => {},
      onCommitFiberUnmount: () => {},
      onPostCommitFiberRoot: () => {},
      onCommitFiberRoot: (_id: number, root: { current: Fiber }) =>
        visit(root.current, root.current.alternate),
    },
  })
}

const resetRenders = (page: Page) =>
  page.evaluate(() => (window as unknown as RenderWindow).__renders.reset())

const readRenders = (page: Page): Promise<RenderCounts> =>
  page.evaluate(() => ({ ...(window as unknown as RenderWindow).__renders.counts }))

async function openLobby(page: Page, baseURL: string, userId: string) {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET must be set to the value used by the web server')
  const user = { id: userId, name: 'Bin', email: 'bin@x.io' }
  const value = await encode({ token: { ...user, sub: userId }, secret, salt: COOKIE })
  await page.context().addCookies([{ name: COOKIE, value, url: baseURL }])
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    (route) =>
      new URL(route.request().url()).pathname === '/api/auth/session'
        ? json(route, { user, expires: '2099-01-01T00:00:00.000Z' })
        : json(route, { success: true, data: {} }),
  )
  await seedSettings(page, { ageGroup: 'kid', lang: 'en', keyboardCase: 'lower' })
  await page.addInitScript(installRenderCounter, COUNTED)
  await page.goto('/lobby')
}

async function startRace(page: Page, rival: RivalSocket): Promise<Race> {
  await page.locator('.mp-menu-btn--create').click({ timeout: 60_000 })
  await page.locator('.mp-form .ui-btn--go').click()
  const code = (await page.locator('.mp-room-code').textContent()) ?? ''

  const joined = new Promise<string>((resolve, reject) => {
    rival.on('room_joined', ({ roomId }) => resolve(roomId))
    rival.on('error', ({ message }) => reject(new Error(message)))
    rival.on('connect_error', reject)
  })
  const started = new Promise<string>((resolve) => {
    rival.on('race_start', ({ text }) => resolve(text))
  })
  rival.connect()
  rival.emit('join_room', { code })
  const roomId = await joined
  await expect(page.locator('.mp-player-card', { hasText: RIVAL_NAME })).toBeVisible()

  await page.locator('.mp-actions .ui-btn--go').click()
  rival.emit('player_ready', { roomId })
  const text = await started
  await expect(page.locator('.word-display .char--active')).toHaveAttribute('data-i', '0', {
    timeout: 60_000,
  })
  await expect(page.locator('.hidden-input')).toBeFocused()
  return { rival, roomId, text }
}

async function sendProgress({ rival, roomId }: Race, steps: number, from = 0) {
  for (let i = from + 1; i <= from + steps; i++) {
    rival.emit('progress', { roomId, currentIndex: i, wpm: 20 + i, accuracy: 100 - i })
    await sleep(PROGRESS_GAP_MS)
  }
}

const typeChar = (page: Page, char: string) =>
  char === ' ' ? page.keyboard.press('Space') : page.keyboard.type(char)

const charAt = (page: Page, index: number) => page.locator(`.word-display .char[data-i="${index}"]`)
const keyOf = (page: Page, char: string) => page.locator(`.keyboard .key[data-key="${char}"]`)
const rivalLane = (page: Page) => page.locator('.mp-track-lane', { hasText: RIVAL_NAME })

async function expectActive(page: Page, text: string, index: number) {
  await expect(charAt(page, index)).toHaveClass(/char--active/)
  await expect(keyOf(page, text[index])).toHaveClass(/key--highlight/)
}

async function waitForFlashesToClear(page: Page) {
  await sleep(FLASH_SETTLE_MS)
  await expect(page.locator('.key--correct, .key--wrong, .key--pressed')).toHaveCount(0)
}

async function recordWrongKeys(page: Page) {
  await page.evaluate(() => {
    const seen: string[] = []
    const keyboard = document.querySelector('.keyboard')
    if (!keyboard) throw new Error('Keyboard not found')
    new MutationObserver((records) => {
      for (const { target } of records) {
        const el = target as HTMLElement
        if (el.classList.contains('key--wrong')) seen.push(el.dataset.key ?? '')
      }
    }).observe(keyboard, { subtree: true, attributes: true, attributeFilter: ['class'] })
    Object.assign(window, { __wrongKeys: seen })
  })
  return () => page.evaluate(() => (window as unknown as { __wrongKeys: string[] }).__wrongKeys)
}

test.describe('race page', () => {
  test.setTimeout(180_000)

  let race: Race
  let rival: RivalSocket

  test.beforeEach(async ({ page, baseURL = '' }, testInfo) => {
    const suffix = `${testInfo.testId}-${testInfo.retry}`
    rival = io(baseURL, {
      autoConnect: false,
      forceNew: true,
      reconnection: false,
      transports: ['websocket'],
      auth: { userId: `rival-${suffix}`, name: RIVAL_NAME, avatar: '🐯' },
    })
    await openLobby(page, baseURL, `me-${suffix}`)
    race = await startRace(page, rival)
  })

  test.afterEach(() => {
    rival.disconnect()
  })

  test('AC-01 rival progress does not re-render the text or the keyboard', async ({ page }) => {
    await typeChar(page, race.text[0])
    await expectActive(page, race.text, 1)
    await waitForFlashesToClear(page)

    await resetRenders(page)
    await sendProgress(race, 6)
    await expect(rivalLane(page)).toContainText('26 WPM')
    const idle = await readRenders(page)
    expect(idle.WordDisplay).toBe(0)
    expect(idle.Keyboard).toBe(0)
    expect(idle.RaceTrack).toBeGreaterThan(0)

    await resetRenders(page)
    await typeChar(page, race.text[1])
    await expectActive(page, race.text, 2)
    const typed = await readRenders(page)
    expect(typed.WordDisplay).toBeGreaterThan(0)
    expect(typed.Keyboard).toBeGreaterThan(0)
  })

  test('AC-04 the track follows the rival and shows a lost connection', async ({ page }) => {
    const width = () =>
      rivalLane(page)
        .locator('.mp-track-progress')
        .evaluate((el) => parseFloat((el as HTMLElement).style.width))
    const left = () =>
      rivalLane(page)
        .locator('.mp-track-runner')
        .evaluate((el) => parseFloat((el as HTMLElement).style.left))

    for (const sent of [2, 4]) {
      await sendProgress(race, 2, sent - 2)
      await expect(rivalLane(page)).toContainText(`${20 + sent} WPM`)
      expect(await width()).toBeCloseTo((sent / race.text.length) * 100, 1)
      expect(await left()).toBeCloseTo((sent / race.text.length) * 100, 1)
    }

    await expect(rivalLane(page)).not.toHaveClass(/mp-track-dc/)
    rival.disconnect()
    await expect(rivalLane(page)).toHaveClass(/mp-track-dc/)
  })

  test('AC-05 typing, wrong keys and the on-screen keyboard still work', async ({ page }) => {
    const { text } = race
    await expectActive(page, text, 0)

    await typeChar(page, text[0])
    await expect(charAt(page, 0)).toHaveClass(/char--correct/)
    await expectActive(page, text, 1)
    await waitForFlashesToClear(page)

    const wrongKeys = await recordWrongKeys(page)
    const wrong = text[1] === 'x' ? 'z' : 'x'
    await typeChar(page, wrong)
    await expect.poll(wrongKeys).toContain(wrong)
    await expectActive(page, text, 1)

    await keyOf(page, text[1]).click()
    await expect(charAt(page, 1)).toHaveClass(/char--correct/)
    await expectActive(page, text, 2)
    await expect(page.locator('.hidden-input')).toBeFocused()
  })
})
