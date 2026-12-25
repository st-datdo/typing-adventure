import { expect, test, type Page } from '@playwright/test'
import { startCustomText } from './helpers/hf'
import { seedSettings, typeText } from './helpers/kr'

const WARM_UP_MS = 1600
const ROUTES = ['/typing-test', '/adventure', '/typing-test', '/adventure', '/typing-test']

interface AudioCounts {
  contexts: number
  tones: number
  listeners: number
}

type AudioWindow = Window & {
  __audio: { contexts: number; tones: number; listeners: Set<unknown> }
  __sameDocument?: boolean
}

const counts = (page: Page): Promise<AudioCounts> =>
  page.evaluate(() => {
    const { contexts, tones, listeners } = (window as unknown as AudioWindow).__audio
    return { contexts, tones, listeners: listeners.size }
  })

async function countAudio(page: Page) {
  await page.addInitScript(() => {
    const log = { contexts: 0, tones: 0, listeners: new Set<unknown>() }
    Object.assign(window, { __audio: log })

    const NativeAudioContext = window.AudioContext
    window.AudioContext = class extends NativeAudioContext {
      constructor(options?: AudioContextOptions) {
        super(options)
        log.contexts++
      }
    }
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (when?: number) {
      log.tones++
      start.call(this, when)
    }

    class Utterance {
      lang = ''
      rate = 1
      pitch = 1
      voice: unknown = null
      constructor(public text: string) {}
    }
    const voices = ['vi-VN', 'en-US'].map((lang) => ({
      lang,
      name: lang,
      localService: true,
      default: false,
    }))
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => voices,
        speak: () => {},
        cancel: () => {},
        addEventListener: (type: string, cb: unknown) => {
          if (type === 'voiceschanged') log.listeners.add(cb)
        },
        removeEventListener: (type: string, cb: unknown) => {
          if (type === 'voiceschanged') log.listeners.delete(cb)
        },
      },
    })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: Utterance,
    })
  })
}

async function typeOneKey(page: Page) {
  await startCustomText(page, 'fa jk')
  const before = await counts(page)
  await typeText(page, 'f')
  await expect(page.locator('.word-display .char--correct')).toHaveCount(1)
  await expect.poll(async () => (await counts(page)).tones).toBeGreaterThan(before.tones)
}

test('AC-06 leaving and coming back keeps one AudioContext and one speech listener', async ({
  page,
}) => {
  test.setTimeout(180_000)
  const errors: Error[] = []
  page.on('pageerror', (e) => errors.push(e))
  await countAudio(page)
  await seedSettings(page, {
    ageGroup: 'big',
    lang: 'vi',
    postureSeen: true,
    soundEnabled: true,
    soundMode: 'character',
    effectsLevel: 'few',
    errorMode: 'block',
    readGuide: false,
  })
  await page.goto('/')
  await page.locator('.word-display .char').first().waitFor()
  await page.evaluate(() => {
    ;(window as unknown as AudioWindow).__sameDocument = true
  })
  await page.waitForTimeout(WARM_UP_MS)
  await typeOneKey(page)
  const first = await counts(page)
  expect(first.contexts).toBe(1)

  for (const route of ROUTES) {
    await page.getByRole('button', { name: 'Menu' }).click()
    await page.locator(`.side-nav--open a[href="${route}"]`).click()
    await page.waitForURL(`**${route}`)
    await expect(page.locator('.word-display')).toHaveCount(0)
    await expect.poll(async () => (await counts(page)).listeners).toBeLessThanOrEqual(1)

    await page.locator('a[href="/"]').first().click()
    await page.locator('.word-display .char').first().waitFor()
    await page.waitForTimeout(WARM_UP_MS)
    await typeOneKey(page)
    const back = await counts(page)
    expect(back.contexts).toBe(1)
    expect(back.listeners).toBeLessThanOrEqual(first.listeners)
  }

  expect(await page.evaluate(() => (window as unknown as AudioWindow).__sameDocument)).toBe(true)
  expect(errors).toEqual([])
})
