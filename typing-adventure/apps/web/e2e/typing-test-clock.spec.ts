import { expect, test, type Page } from '@playwright/test'
import { t, tReplace } from '@typing-adventure/i18n'
import { TYPING_TEST_PASSAGES } from '@typing-adventure/game-engine'
import { seedSettings, typeText } from './helpers/kr'

const NOW = new Date('2026-12-25T08:00:00Z')
const PASSAGE = TYPING_TEST_PASSAGES.easy

const timer = (page: Page) => page.locator('.typing-test__timer')
const left = (seconds: number) => tReplace('vi', 'ttTimeLeft', seconds)
const button = (page: Page, key: 'ttStart' | 'ttRetry') =>
  page.getByRole('button', { name: t('vi', key), exact: true })

async function propsChanged(page: Page): Promise<boolean> {
  return page.evaluate(async () => {
    await new Promise<void>((resolve) => {
      const channel = new MessageChannel()
      channel.port1.onmessage = () => resolve()
      channel.port2.postMessage(null)
    })
    const el = document.querySelector('.word-display')
    if (!el) throw new Error('.word-display is missing')
    const key = Object.keys(el).find((k) => k.startsWith('__reactProps$'))
    if (!key) throw new Error('__reactProps$ is missing')
    const store = window as unknown as { __lastProps?: unknown }
    const props = (el as unknown as Record<string, unknown>)[key]
    const changed = store.__lastProps !== props
    store.__lastProps = props
    return changed
  })
}

test.beforeEach(async ({ page }) => {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    (route) => route.fulfill({ status: 200, contentType: 'application/json', body: 'null' }),
  )
  await seedSettings(page, { ageGroup: 'big', lang: 'vi', soundEnabled: false })
  await page.clock.install({ time: NOW })
  await page.goto('/typing-test')
  await button(page, 'ttStart').waitFor()
  await page.clock.pauseAt(new Date(NOW.getTime() + 3_600_000))
  await button(page, 'ttStart').click()
  await expect(timer(page)).toHaveText(t('vi', 'ttPressToStart'))
})

test('AC-01 the passage does not re-render while the clock ticks', async ({ page }) => {
  await typeText(page, PASSAGE[0])
  await expect(timer(page)).toHaveText(left(60))
  await propsChanged(page)

  let renders = 0
  for (let i = 0; i < 15; i++) {
    await page.clock.runFor(200)
    if (await propsChanged(page)) renders++
  }
  await expect(timer(page)).toHaveText(left(57))
  if (await propsChanged(page)) renders++
  expect(renders).toBe(0)

  await typeText(page, PASSAGE[1])
  await expect.poll(() => propsChanged(page)).toBe(true)
})

test('AC-06 retry after time up restarts from a full clock', async ({ page }) => {
  await typeText(page, PASSAGE[0])
  await expect(timer(page)).toHaveText(left(60))
  await page.clock.runFor(60_200)
  await expect(page.getByRole('heading', { name: t('vi', 'ttResult') })).toBeVisible()

  await button(page, 'ttRetry').click()
  await expect(timer(page)).toHaveText(t('vi', 'ttPressToStart'))
  await typeText(page, PASSAGE[0])
  await expect(timer(page)).toHaveText(left(60))
})
