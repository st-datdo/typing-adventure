import { expect, test, type Page } from '@playwright/test'
import { startCustomText } from './helpers/hf'
import { seedSettings, textToType, typeText } from './helpers/kr'

const TEXT = 'con meo'

type SpeechWindow = Window & { __speechLog: string[] }

const speechLog = (page: Page) =>
  page.evaluate(() => (window as unknown as SpeechWindow).__speechLog)

const clearSpeechLog = (page: Page) =>
  page.evaluate(() => {
    ;(window as unknown as SpeechWindow).__speechLog = []
  })

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as SpeechWindow
    w.__speechLog = []
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [],
        addEventListener: () => {},
        removeEventListener: () => {},
        speak: () => w.__speechLog.push('speak'),
        cancel: () => w.__speechLog.push('cancel'),
      },
    })
  })
  await seedSettings(page, {
    ageGroup: 'big',
    lang: 'vi',
    postureSeen: true,
    soundMode: 'word',
  })
  await page.goto('/')
  await page.locator('.word-display .char').first().waitFor()
  await startCustomText(page, TEXT)
  await expect.poll(() => textToType(page)).toBe(TEXT)
})

test('AC-02 restarting halfway stops the word being read', async ({ page }) => {
  await typeText(page, 'con')
  await expect(page.locator('.word-display .char--correct')).toHaveCount(3)
  await expect.poll(() => speechLog(page)).toContain('speak')
  await clearSpeechLog(page)
  await page.getByRole('button', { name: 'Chơi lại từ đầu' }).click()
  await expect(page.locator('.word-display .char--correct')).toHaveCount(0)
  const log = await speechLog(page)
  expect(log).toContain('cancel')
  expect(log).not.toContain('speak')
})

test('AC-03 play again on the result board stops the word being read', async ({ page }) => {
  await typeText(page, TEXT)
  await expect(page.locator('.celebration-content')).toBeVisible()
  await expect.poll(() => speechLog(page)).toContain('speak')
  await clearSpeechLog(page)
  await page.locator('.celebration-actions .ui-btn--go').click()
  await expect(page.locator('.celebration-content')).toHaveCount(0)
  expect(await speechLog(page)).toContain('cancel')
})
