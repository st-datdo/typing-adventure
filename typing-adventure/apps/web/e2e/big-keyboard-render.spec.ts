import { expect, test, type Page } from '@playwright/test'
import { seedSettings } from './helpers/kr'

const FRAMES = 60
const FLASH_MS = 400

const GAMES = [
  { name: 'balloon', item: '.games-balloon-item' },
  { name: 'meteor', item: '.games-meteor-item' },
] as const

async function startGame(page: Page, name: string, item: string) {
  await page.goto('/games')
  await page.locator(`.games-card--${name}`).click()
  if (name === 'meteor') await page.getByRole('radio', { name: 'Hàng giữa' }).click()
  await page.locator('.little-btn--go').click()
  await page.locator(item).first().waitFor()
}

async function sampleFrames(page: Page, item: string, typeWrongKey: boolean) {
  return page.evaluate(
    async ({ item, frames, typeWrongKey }) => {
      const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))
      const readProps = () => {
        const button = document.querySelector('.little-key[aria-label="A"]')
        if (!button) throw new Error('Key A not found')
        const name = Object.keys(button).find((k) => k.startsWith('__reactProps$'))
        if (!name) throw new Error('__reactProps$ not found on .little-key')
        return (button as unknown as Record<string, unknown>)[name]
      }
      const readPositions = () =>
        Array.from(document.querySelectorAll<HTMLElement>(item), (el) => el.style.cssText).join('|')

      if (typeWrongKey) {
        const firstLetters = Array.from(document.querySelectorAll(item), (el) =>
          (el.textContent ?? '').trim().charAt(0).toLowerCase(),
        )
        const key = Array.from('zxcvbnmqwertyuiop').find((c) => !firstLetters.includes(c))
        if (!key) throw new Error('No unmatched letter')
        requestAnimationFrame(() =>
          window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })),
        )
      }

      let props = readProps()
      let positions = readPositions()
      let renders = 0
      let moves = 0
      for (let i = 0; i < frames; i++) {
        await nextFrame()
        const nextProps = readProps()
        const nextPositions = readPositions()
        if (nextProps !== props) renders++
        if (nextPositions !== positions) moves++
        props = nextProps
        positions = nextPositions
      }
      return { renders, moves }
    },
    { item, frames: FRAMES, typeWrongKey },
  )
}

async function pressKey(
  page: Page,
  item: string,
  options: { match: boolean; via: 'keydown' | 'pointerdown'; times: number },
) {
  return page.evaluate(
    async ({ item, match, via, times }) => {
      const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))
      const firstLetters = Array.from(document.querySelectorAll(item), (el) =>
        (el.textContent ?? '').trim().charAt(0).toLowerCase(),
      )
      const key = match
        ? firstLetters[0]
        : Array.from('abcdefghijklmnopqrstuvwxyz').find((c) => !firstLetters.includes(c))
      if (!key) throw new Error('No suitable letter')
      const find = () => {
        const button = document.querySelector(`.little-key[aria-label="${key.toUpperCase()}"]`)
        if (!button) throw new Error(`Key ${key} not found`)
        return button
      }

      const buttons: Element[] = []
      const classes: string[][] = []
      const pressedAt: number[] = []
      for (let i = 0; i < times; i++) {
        pressedAt.push(performance.now())
        if (via === 'keydown') {
          window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
        } else {
          find().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }))
        }
        await nextFrame()
        await nextFrame()
        buttons.push(find())
        classes.push(Array.from(find().classList))
      }

      const last = pressedAt[pressedAt.length - 1]
      while (/little-key--(wrong|pressed)/.test(find().className)) {
        if (performance.now() - last > 5000) throw new Error('Key flash never cleared')
        await nextFrame()
      }
      return {
        classes,
        gapMs: last - pressedAt[0],
        flashMs: performance.now() - last,
        distinctButtons: new Set(buttons).size,
      }
    },
    { item, ...options },
  )
}

for (const { name, item } of GAMES) {
  test.describe(`BigKeyboard in ${name}`, () => {
    test.beforeEach(async ({ page }) => {
      await seedSettings(page, { ageGroup: 'kid', lang: 'vi' })
      await startGame(page, name, item)
    })

    test('AC-01 does not re-render while objects move and no key is typed', async ({ page }) => {
      const idle = await sampleFrames(page, item, false)
      expect(idle.moves).toBeGreaterThan(FRAMES / 2)
      expect(idle.renders).toBe(0)

      const typed = await sampleFrames(page, item, true)
      expect(typed.renders).toBeGreaterThan(0)
    })

    test('AC-02 a matching key flashes pressed then clears', async ({ page }) => {
      const result = await pressKey(page, item, { match: true, via: 'keydown', times: 1 })
      expect(result.classes[0]).toContain('little-key--pressed')
      expect(result.classes[0]).not.toContain('little-key--wrong')
      expect(result.flashMs).toBeGreaterThan(FLASH_MS - 50)
      expect(result.flashMs).toBeLessThan(FLASH_MS + 400)
    })

    test('AC-02 an unmatched key flashes wrong then clears', async ({ page }) => {
      const result = await pressKey(page, item, { match: false, via: 'keydown', times: 1 })
      expect(result.classes[0]).toContain('little-key--wrong')
      expect(result.classes[0]).not.toContain('little-key--pressed')
      expect(result.flashMs).toBeGreaterThan(FLASH_MS - 50)
      expect(result.flashMs).toBeLessThan(FLASH_MS + 400)
    })

    test('AC-03 repeating the same wrong key restarts the flash', async ({ page }) => {
      const result = await pressKey(page, item, { match: false, via: 'keydown', times: 2 })
      expect(result.gapMs).toBeLessThan(FLASH_MS)
      expect(result.distinctButtons).toBe(2)
      expect(result.classes[1]).toContain('little-key--wrong')
    })

    test('AC-04 touching an on-screen key counts as typing', async ({ page }) => {
      const result = await pressKey(page, item, { match: false, via: 'pointerdown', times: 1 })
      expect(result.classes[0]).toContain('little-key--wrong')
    })
  })
}
