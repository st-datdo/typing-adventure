import { expect, test, type Page } from '@playwright/test'
import { readSettings, seedSettings } from './helpers/kr'

const SURFACES = ['.side-nav', '.word-display .char', '.keyboard .key']

const BASE_VOWELS = ['a', 'ă', 'â', 'e', 'ê', 'i', 'o', 'ô', 'ơ', 'u', 'ư', 'y']
const TONES = ['', '\u0300', '\u0301', '\u0309', '\u0303', '\u0323']
const LOWER = BASE_VOWELS.flatMap((v) => TONES.map((tone) => (v + tone).normalize('NFC'))).join('')
const VIETNAMESE = `${LOWER}đ${LOWER.toUpperCase()}Đ`

async function boot(page: Page, settings: Record<string, unknown> = {}) {
  await seedSettings(page, { ageGroup: 'big', lang: 'vi', soundEnabled: false, ...settings })
  await page.goto('/')
  await page.locator('.word-display .char').first().waitFor()
  await page.waitForTimeout(900)
}

async function openSettings(page: Page, name = /Cài đặt/) {
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.locator('.side-nav-actions').getByRole('button', { name }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
}

const fontSwitch = (page: Page, group = 'Trợ năng', name = 'Phông chữ dễ đọc') =>
  page.getByRole('group', { name: group }).getByRole('checkbox', { name })

const toggle = (page: Page) =>
  page.getByRole('group', { name: 'Trợ năng' }).locator('.ta-toggle').first().click()

async function expectFont(page: Page, font: RegExp) {
  const families = await page.evaluate(
    (sels) => sels.map((s) => getComputedStyle(document.querySelector(s)!).fontFamily),
    SURFACES,
  )
  for (const family of families) expect(family.split(',')[0]).toMatch(font)
}

test.describe('RF readable font', () => {
  test('RF-01 RF-02 the switch starts off and swaps the font both ways without reload', async ({
    page,
  }) => {
    await boot(page)
    await openSettings(page)
    await expect(fontSwitch(page)).not.toBeChecked()
    await expect(page.locator('html')).not.toHaveAttribute('data-font')
    await expectFont(page, /Baloo/i)

    await toggle(page)
    await expect(fontSwitch(page)).toBeChecked()
    await expect(page.locator('html')).toHaveAttribute('data-font', 'readable')
    await expectFont(page, /Lexend/i)

    await toggle(page)
    await expect(fontSwitch(page)).not.toBeChecked()
    await expect(page.locator('html')).not.toHaveAttribute('data-font')
    await expectFont(page, /Baloo/i)
  })

  test('RF-01 english names', async ({ page }) => {
    await boot(page, { lang: 'en' })
    await openSettings(page, /Settings/)
    await expect(fontSwitch(page, 'Accessibility', 'Easy-to-read font')).not.toBeChecked()
  })

  test('RF-03 every Vietnamese letter is drawn with Lexend', async ({ page }) => {
    expect(Array.from(VIETNAMESE)).toHaveLength(146)
    await boot(page, { readableFont: true })
    await page.evaluate(async (text) => {
      const el = document.createElement('p')
      el.id = 'rf-probe'
      el.textContent = text
      document.body.append(el)
      await document.fonts.load(`16px ${getComputedStyle(el).fontFamily}`, text)
      await document.fonts.ready
    }, VIETNAMESE)

    const cdp = await page.context().newCDPSession(page)
    await cdp.send('DOM.enable')
    await cdp.send('CSS.enable')
    const { root } = await cdp.send('DOM.getDocument')
    const { nodeId } = await cdp.send('DOM.querySelector', {
      nodeId: root.nodeId,
      selector: '#rf-probe',
    })
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
    expect(fonts.reduce((sum, f) => sum + f.glyphCount, 0)).toBeGreaterThan(0)
    for (const f of fonts) {
      expect(f.familyName).toMatch(/^Lexend/)
      expect(f.isCustomFont).toBe(true)
    }
  })

  test('RF-04 the boot script applies the font when React never runs', async ({ page }) => {
    await seedSettings(page, { ageGroup: 'big', lang: 'vi', readableFont: true })
    let blocked = 0
    await page.route('**/_next/static/chunks/**/*.js*', (route) => {
      blocked++
      return route.abort()
    })
    await page.goto('/')
    expect(blocked).toBeGreaterThan(0)
    await expect(page.locator('html')).toHaveAttribute('data-font', 'readable')
  })

  test('RF-04 a guest keeps the choice after reload', async ({ page }) => {
    await boot(page)
    await openSettings(page)
    await toggle(page)
    await expect.poll(async () => (await readSettings(page)).readableFont).toBe(true)
    await page.reload()
    await page.locator('.word-display .char').first().waitFor()
    await expect(page.locator('html')).toHaveAttribute('data-font', 'readable')
    await expectFont(page, /Lexend/i)
    await openSettings(page)
    await expect(fontSwitch(page)).toBeChecked()
  })
})
