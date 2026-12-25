import { expect, test, type Page } from '@playwright/test'
import { seedSettings, textToType, typeText } from './helpers/kr'

const WORDS: Record<string, string[]> = {
  'pack-a': ['zebra', 'koala', 'llama'],
  'pack-b': ['violin', 'guitar', 'piano'],
}

const LIST = Object.entries(WORDS).map(([id, words]) => ({
  id,
  name: id,
  level: 'easy',
  category: null,
  isDefault: false,
  wordCount: words.length,
}))

const LOAD_FAILED = 'Không tải được bộ từ này. Bé thử lại nhé!'

interface MockOptions {
  detailStatus?: number
  hold?: Promise<void>
  holdId?: string
  failFirstList?: boolean
}

async function mockPacks(page: Page, options: MockOptions = {}) {
  const requests: string[] = []
  let listCalls = 0
  await page.route('**/api/wordpacks**', async (route) => {
    const url = new URL(route.request().url())
    requests.push(url.pathname + url.search)
    const id = url.pathname.split('/')[3]
    if (!id) {
      listCalls++
      if (options.failFirstList && listCalls === 1) {
        return route.fulfill({ status: 500, json: { success: false, error: 'down' } })
      }
      return route.fulfill({ json: { success: true, data: LIST } })
    }
    if (options.hold && id === options.holdId) await options.hold
    if (options.detailStatus) {
      return route.fulfill({
        status: options.detailStatus,
        json: { success: false, error: 'down' },
      })
    }
    const summary = LIST.find((p) => p.id === id)
    return route.fulfill({ json: { success: true, data: { ...summary, words: WORDS[id] } } })
  })
  return requests
}

async function start(page: Page) {
  await seedSettings(page, { ageGroup: 'big', lang: 'vi', postureSeen: true })
  await page.goto('/')
  await page.locator('.word-display .char').first().waitFor()
}

async function openMenu(page: Page) {
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.locator('.side-nav--open')).toBeVisible()
}

async function closeMenu(page: Page) {
  await page.keyboard.press('Escape')
  await expect(page.locator('.side-nav--open')).toHaveCount(0)
}

const allFrom = async (page: Page, id: string) =>
  (await textToType(page))
    .trim()
    .split(/\s+/)
    .every((w) => WORDS[id].includes(w))

function gate() {
  let release!: () => void
  const hold = new Promise<void>((resolve) => {
    release = resolve
  })
  return { hold, release }
}

test('AC-01 the typing screen asks for no word pack before the menu opens', async ({ page }) => {
  const requests = await mockPacks(page)
  await start(page)
  await page.waitForLoadState('networkidle')
  expect(requests).toEqual([])
})

test('AC-02 the list is requested once across menu visits', async ({ page }) => {
  const requests = await mockPacks(page)
  await start(page)
  await openMenu(page)
  await expect(page.locator('#nav-pack')).toBeVisible()
  await closeMenu(page)
  await openMenu(page)
  await expect(page.locator('#nav-pack')).toBeVisible()
  await page.waitForTimeout(300)
  expect(requests).toHaveLength(1)
  expect(requests[0]).toContain('view=summary')
})

test('AC-02 a failed list is requested again on the next visit', async ({ page }) => {
  const requests = await mockPacks(page, { failFirstList: true })
  await start(page)
  await openMenu(page)
  await expect.poll(() => requests.length).toBe(1)
  await page.waitForTimeout(300)
  await expect(page.locator('#nav-pack')).toHaveCount(0)
  await closeMenu(page)
  await openMenu(page)
  await expect(page.locator('#nav-pack')).toBeVisible()
  expect(requests).toHaveLength(2)
})

test('AC-04 picking a pack loads that pack only', async ({ page }) => {
  const requests = await mockPacks(page)
  await start(page)
  await openMenu(page)
  await page.locator('#nav-pack').selectOption('pack-a')
  await expect.poll(() => allFrom(page, 'pack-a')).toBe(true)
  await expect(page.locator('#nav-pack')).toHaveValue('pack-a')
  expect(requests.slice(1)).toEqual(['/api/wordpacks/pack-a'])
})

test('AC-05 a failed pack keeps the round and says so', async ({ page }) => {
  await mockPacks(page, { detailStatus: 500 })
  await start(page)
  const before = await textToType(page)
  await openMenu(page)
  await page.locator('#nav-pack').selectOption('pack-a')
  await expect(page.locator('.side-nav').getByRole('status')).toHaveText(LOAD_FAILED)
  await expect(page.locator('#nav-pack')).toHaveValue('default')
  expect(await textToType(page)).toBe(before)
})

test('AC-06 a late answer does not replace a newer pick', async ({ page }) => {
  const { hold, release } = gate()
  await mockPacks(page, { hold, holdId: 'pack-a' })
  await start(page)
  await openMenu(page)
  await page.locator('#nav-pack').selectOption('pack-a')
  await page.locator('#nav-pack').selectOption('pack-b')
  await expect.poll(() => allFrom(page, 'pack-b')).toBe(true)
  const answered = page.waitForResponse('**/api/wordpacks/pack-a')
  release()
  await answered
  await page.waitForTimeout(300)
  await expect(page.locator('#nav-pack')).toHaveValue('pack-b')
  expect(await allFrom(page, 'pack-b')).toBe(true)
})

test('AC-06 a late answer does not restart a round being typed', async ({ page }) => {
  const { hold, release } = gate()
  await mockPacks(page, { hold, holdId: 'pack-a' })
  await start(page)
  const before = await textToType(page)
  await openMenu(page)
  await page.locator('#nav-pack').selectOption('pack-a')
  await closeMenu(page)
  await typeText(page, before.slice(0, 3))
  await expect(page.locator('.char--correct')).toHaveCount(3)
  const answered = page.waitForResponse('**/api/wordpacks/pack-a')
  release()
  await answered
  await page.waitForTimeout(300)
  expect(await textToType(page)).toBe(before)
  await expect(page.locator('.char--correct')).toHaveCount(3)
  await openMenu(page)
  await expect(page.locator('#nav-pack')).toHaveValue('default')
})
