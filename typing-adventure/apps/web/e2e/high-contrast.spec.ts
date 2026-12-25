import { expect, test, type Page } from '@playwright/test'
import { readSettings, seedSettings, textToType, typeText } from './helpers/kr'

const THEMES = ['light', 'dark', 'colorful'] as const
const ATTR = 'data-high-contrast'

const GAME = [
  '.char--pending',
  '.char--active',
  '.char--correct',
  '.char--wrong',
  '.keyboard .key:not(.key--highlight)',
  '.keyboard .key--highlight',
  '.numpad-toggle',
  '.stat-label',
  '.stat-value',
  '.ui-topbar-title',
  '.ui-topbar-sub',
]
const MENU = [
  '.side-nav-title',
  '.side-nav .ui-label',
  '.side-nav .ui-select',
  '.side-nav .choice-label',
  '.side-nav .ui-btn',
  '.side-nav-section',
]

async function boot(page: Page, settings: Record<string, unknown> = {}) {
  await seedSettings(page, {
    ageGroup: 'big',
    lang: 'vi',
    soundEnabled: false,
    effectsLevel: 'few',
    errorMode: 'free',
    ...settings,
  })
  await page.goto('/')
  await page.locator('.word-display .char').first().waitFor()
  await page.waitForTimeout(900)
}

async function measure(page: Page, selectors: string[]) {
  return page.evaluate((sels) => {
    const parse = (value: string) => {
      const [r, g, b, a = 1] = (value.match(/[\d.]+/g) ?? []).map(Number)
      return { rgb: [r, g, b], a }
    }
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => {
        const c = v / 255
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    return sels.flatMap((selector) => {
      const found = Array.from(document.querySelectorAll(selector))
      if (found.length === 0) return [{ selector, ratio: 0, opacity: 0 }]
      return found.map((el) => {
        let opacity = 1
        let background: number[] | null = null
        for (let at: Element | null = el; at; at = at.parentElement) {
          const style = getComputedStyle(at)
          opacity *= Number(style.opacity)
          const color = parse(style.backgroundColor)
          if (!background && color.a === 1) background = color.rgb
        }
        const pair = [
          luminance(parse(getComputedStyle(el).color).rgb),
          luminance(background ?? [255, 255, 255]),
        ].sort((x, y) => y - x)
        return { selector, ratio: (pair[0] + 0.05) / (pair[1] + 0.05), opacity }
      })
    })
  }, selectors)
}

async function expectReadable(page: Page, selectors: string[]) {
  for (const { selector, ratio, opacity } of await measure(page, selectors)) {
    expect(ratio, selector).toBeGreaterThanOrEqual(4.5)
    expect(opacity, selector).toBe(1)
  }
}

async function typeWithOneMistake(page: Page) {
  const text = await textToType(page)
  await typeText(page, text.slice(0, 2), 20)
  await typeText(page, text[2].toLowerCase() === 'q' ? 'w' : 'q', 20)
  await expect(page.locator('.char--wrong')).toHaveCount(1)
  await page.waitForTimeout(500)
}

async function openSettings(page: Page) {
  await page.getByRole('button', { name: 'Menu' }).click()
  await page
    .locator('.side-nav-actions')
    .getByRole('button', { name: /Cài đặt/ })
    .click()
  await expect(page.getByRole('dialog')).toBeVisible()
}

const highContrastSwitch = (page: Page) =>
  page.getByRole('group', { name: 'Trợ năng' }).getByRole('checkbox', { name: 'Tương phản cao' })

test.describe('high contrast', () => {
  for (const theme of THEMES) {
    test(`AC-02 AC-03 ${theme} typing screen and menu`, async ({ page }) => {
      await boot(page, { theme, highContrast: true })
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await typeWithOneMistake(page)
      await expectReadable(page, GAME)

      const shape = (selector: string) =>
        page
          .locator(selector)
          .first()
          .evaluate((el) => {
            const s = getComputedStyle(el)
            return {
              outline: s.outlineStyle,
              line: s.textDecorationLine,
              style: s.textDecorationStyle,
            }
          })
      expect((await shape('.char--active')).outline).toBe('solid')
      expect(await shape('.char--wrong')).toEqual({
        outline: 'solid',
        line: 'underline',
        style: 'wavy',
      })
      expect(await shape('.char--correct')).toEqual({
        outline: 'none',
        line: 'underline',
        style: 'solid',
      })

      await page.getByRole('button', { name: 'Menu' }).click()
      await expect(page.locator('.side-nav--open')).toBeVisible()
      await page.waitForTimeout(400)
      await expectReadable(page, MENU)
    })
  }

  test('AC-01 AC-04 the switch starts off and turns the mode on and off', async ({ page }) => {
    await boot(page, { theme: 'dark' })
    await openSettings(page)
    await expect(highContrastSwitch(page)).not.toBeChecked()
    await expect(page.locator('html')).not.toHaveAttribute(ATTR)
    const label = page.locator('label.ta-toggle', {
      has: page.getByRole('checkbox', { name: 'Tương phản cao' }),
    })
    await label.click()
    await expect(highContrastSwitch(page)).toBeChecked()
    await expect(page.locator('html')).toHaveAttribute(ATTR, 'true')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await label.click()
    await expect(page.locator('html')).not.toHaveAttribute(ATTR)
  })

  test('AC-05 reload keeps the attribute from the first paint on', async ({ page }) => {
    await page.addInitScript((name) => {
      const log: (string | null)[] = []
      Object.assign(window, { __hcLog: log })
      new MutationObserver((records) => {
        for (const r of records) {
          if (r.target === document.documentElement) {
            log.push(document.documentElement.getAttribute(name))
          }
        }
      }).observe(document, { attributes: true, attributeFilter: [name], subtree: true })
    }, ATTR)
    await boot(page, { highContrast: true })
    await page.reload()
    await page.locator('.word-display .char').first().waitFor()
    await page.waitForTimeout(900)
    await expect(page.locator('html')).toHaveAttribute(ATTR, 'true')
    const log = await page.evaluate(
      () => (window as unknown as { __hcLog: (string | null)[] }).__hcLog,
    )
    expect(log.length).toBeGreaterThan(0)
    expect(log).not.toContain(null)
    expect((await readSettings(page)).highContrast).toBe(true)
  })
})
