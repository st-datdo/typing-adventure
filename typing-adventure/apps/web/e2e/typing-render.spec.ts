import { expect, test, type Page } from '@playwright/test'
import { startCustomText } from './helpers/hf'
import { seedSettings, textToType, typeText } from './helpers/kr'

const TEXT = 'asdf jkl asdf jkl asdf jkl asdf'
const FLASH_SETTLE_MS = 500
const PACK_WORDS = ['zebra', 'koala', 'llama']
const PACK = {
  id: 'pack-a',
  name: 'pack-a',
  level: 'easy',
  category: null,
  isDefault: false,
  wordCount: PACK_WORDS.length,
}

interface CounterWindow {
  __renders: Map<Element, number>
  __classChanges: Set<Element>
}

async function start(page: Page, settings: Record<string, unknown> = {}) {
  await seedSettings(page, { ageGroup: 'big', lang: 'vi', postureSeen: true, ...settings })
  await page.goto('/')
  await page.locator('.word-display .char').first().waitFor()
}

async function startWithText(page: Page, settings: Record<string, unknown> = {}) {
  await start(page, settings)
  await startCustomText(page, TEXT)
  await expect.poll(() => textToType(page)).toBe(TEXT)
}

async function countRenders(page: Page, selector: string) {
  await page.waitForTimeout(FLASH_SETTLE_MS)
  await page.evaluate((sel) => {
    const renders = new Map<Element, number>()
    const classChanges = new Set<Element>()
    const elements = Array.from(document.querySelectorAll(sel))
    if (elements.length === 0) throw new Error(`${sel} not found`)
    const observer = new MutationObserver((records) => {
      for (const { target } of records) classChanges.add(target as Element)
    })
    for (const element of elements) {
      const name = Object.keys(element).find((k) => k.startsWith('__reactProps$'))
      if (!name) throw new Error(`__reactProps$ not found on ${sel}`)
      let props = (element as unknown as Record<string, unknown>)[name]
      renders.set(element, 0)
      Object.defineProperty(element, name, {
        configurable: true,
        enumerable: true,
        get: () => props,
        set: (next: unknown) => {
          props = next
          renders.set(element, (renders.get(element) ?? 0) + 1)
        },
      })
      observer.observe(element, { attributes: true, attributeFilter: ['class'] })
    }
    Object.assign(window, { __renders: renders, __classChanges: classChanges })
  }, selector)
}

const resetCounts = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as CounterWindow
    for (const element of w.__renders.keys()) w.__renders.set(element, 0)
    w.__classChanges.clear()
  })

const readCounts = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as CounterWindow
    return Array.from(w.__renders, ([element, renders]) => ({
      key: element.getAttribute('data-key') ?? element.id,
      renders,
      classChanged: w.__classChanges.has(element),
    }))
  })

const totalRenders = async (page: Page) =>
  (await readCounts(page)).reduce((sum, { renders }) => sum + renders, 0)

const dispatchKey = (page: Page, type: 'keydown' | 'keyup', repeat = false, times = 1) =>
  page.evaluate(
    async ({ type, repeat, times }) => {
      for (let i = 0; i < times; i++) {
        window.dispatchEvent(new KeyboardEvent(type, { key: 'a', repeat }))
        await new Promise((resolve) => requestAnimationFrame(resolve))
      }
    },
    { type, repeat, times },
  )

const keyOf = (page: Page, key: string) => page.locator(`.keyboard .key[data-key="${key}"]`)

async function openMenu(page: Page) {
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.locator('.side-nav--open')).toBeVisible()
}

test('AC-01 typing does not re-render the closed menu', async ({ page }) => {
  await startWithText(page)
  await countRenders(page, '#side-nav')

  await typeText(page, TEXT.slice(0, 20))
  await expect(page.locator('.char--correct')).toHaveCount(20)
  await page.waitForTimeout(FLASH_SETTLE_MS)
  expect(await totalRenders(page)).toBe(0)

  await openMenu(page)
  expect(await totalRenders(page)).toBeGreaterThan(0)
})

test('AC-02 only the keys whose class changes re-render', async ({ page }) => {
  await startWithText(page)
  await countRenders(page, '.keyboard .key')

  for (const [typed, chars] of [
    [1, TEXT.slice(0, 1)],
    [4, TEXT.slice(1, 4)],
  ] as const) {
    await resetCounts(page)
    await typeText(page, chars)
    await expect(page.locator('.char--correct')).toHaveCount(typed)
    await page.waitForTimeout(FLASH_SETTLE_MS)

    const counts = await readCounts(page)
    expect(counts.filter((k) => k.renders > 0).map((k) => k.key)).toContain(chars[0])
    expect(counts.filter((k) => k.renders > 0 && !k.classChanged)).toEqual([])
    expect(counts.filter((k) => k.renders === 0).length).toBeGreaterThan(counts.length / 2)
  }
})

test('AC-03 repeated keydowns of a held key do not re-render the keyboard', async ({ page }) => {
  await startWithText(page)
  await countRenders(page, '.keyboard, .keyboard .key')

  await dispatchKey(page, 'keydown')
  await expect(keyOf(page, 'a')).toHaveClass(/key--pressed/)
  expect(await totalRenders(page)).toBeGreaterThan(0)
  await page.waitForTimeout(FLASH_SETTLE_MS)

  await resetCounts(page)
  await dispatchKey(page, 'keydown', true, 10)
  expect(await totalRenders(page)).toBe(0)
  await expect(keyOf(page, 'a')).toHaveClass(/key--pressed/)

  await dispatchKey(page, 'keyup')
  await expect(keyOf(page, 'a')).not.toHaveClass(/key--pressed/)
})

test('AC-05 picking a word pack after typing changes the text', async ({ page }) => {
  await page.route(/\/api\/wordpacks/, (route) => {
    const id = new URL(route.request().url()).pathname.split('/')[3]
    return route.fulfill({
      json: { success: true, data: id ? { ...PACK, words: PACK_WORDS } : [PACK] },
    })
  })
  await start(page)
  await typeText(page, (await textToType(page)).slice(0, 3))
  await expect(page.locator('.char--correct')).toHaveCount(3)

  await openMenu(page)
  await page.locator('#nav-pack').selectOption(PACK.id)
  await expect
    .poll(async () =>
      (await textToType(page))
        .trim()
        .split(/\s+/)
        .every((word) => PACK_WORDS.includes(word)),
    )
    .toBe(true)
  await expect(page.locator('.char--correct')).toHaveCount(0)
})

for (const { button, title } of [
  { button: 'Cài đặt', title: '#settings-title' },
  { button: 'Lịch sử', title: '#history-title' },
]) {
  test(`AC-05 the ${button} button opens its panel and closes the menu`, async ({ page }) => {
    await startWithText(page)
    await typeText(page, TEXT.slice(0, 3))
    await openMenu(page)
    await page.locator('.side-nav').getByRole('button', { name: button }).click()
    await expect(page.locator(title)).toBeVisible()
    await expect(page.locator('.side-nav--open')).toHaveCount(0)
  })
}

test('AC-06 on-screen keys type at the start and in the middle of a round', async ({ page }) => {
  await startWithText(page)
  await keyOf(page, TEXT[0]).click()
  await keyOf(page, TEXT[1]).click()
  await expect(page.locator('.char--correct')).toHaveCount(2)

  await typeText(page, TEXT.slice(2, 4))
  await keyOf(page, TEXT[4]).click()
  await keyOf(page, TEXT[5]).click()
  await expect(page.locator('.char--correct')).toHaveCount(6)
})

test('AC-06 the on-screen Backspace clears a mistake', async ({ page }) => {
  await startWithText(page, { errorMode: 'fix1' })
  await keyOf(page, 'x').click()
  await expect(page.locator('.char--wrong')).toHaveCount(1)
  await expect(keyOf(page, 'backspace')).toHaveClass(/key--highlight/)

  await keyOf(page, 'backspace').click()
  await expect(page.locator('.char--wrong')).toHaveCount(0)
  await keyOf(page, TEXT[0]).click()
  await expect(page.locator('.char--correct')).toHaveCount(1)
})
