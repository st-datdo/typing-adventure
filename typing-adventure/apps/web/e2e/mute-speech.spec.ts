import { expect, test, type Page } from '@playwright/test'
import { startCustomText } from './helpers/hf'
import { readSettings, seedSettings, typeText } from './helpers/kr'

interface AudioLog {
  spoken: string[]
  cancels: number
  tones: number
}

type AudioWindow = Window & { __audio: AudioLog }

const audio = (page: Page): Promise<AudioLog> =>
  page.evaluate(() => {
    const { spoken, cancels, tones } = (window as unknown as AudioWindow).__audio
    return { spoken: [...spoken], cancels, tones }
  })

async function boot(page: Page, settings: Record<string, unknown>) {
  await page.addInitScript(() => {
    const log: AudioLog = { spoken: [], cancels: 0, tones: 0 }
    Object.assign(window, { __audio: log })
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
        speak: (u: Utterance) => log.spoken.push(u.text),
        cancel: () => log.cancels++,
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: Utterance,
    })
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (when?: number) {
      log.tones++
      start.call(this, when)
    }
  })
  await seedSettings(page, {
    ageGroup: 'big',
    lang: 'vi',
    postureSeen: true,
    soundEnabled: true,
    effectsLevel: 'few',
    errorMode: 'block',
    readGuide: false,
    ...settings,
  })
  await page.goto('/')
  await page.locator('.word-display .char').first().waitFor()
  await startCustomText(page, 'fa jk')
}

async function typeKeys(page: Page, text: string, total: number) {
  await typeText(page, text)
  await expect(page.locator('.word-display .char--correct')).toHaveCount(total)
}

async function toggleSound(page: Page, on: boolean) {
  const button = page.locator('button.ui-chip[aria-label="Bật/tắt âm thanh"]')
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', String(on))
  await page.locator('.hidden-input').focus()
}

for (const soundMode of ['character', 'word']) {
  test(`AC-01 nothing is read in ${soundMode} mode while sound is off`, async ({ page }) => {
    await boot(page, { soundMode, soundEnabled: false })
    await typeKeys(page, 'fa ', 3)
    expect((await audio(page)).spoken).toEqual([])
  })
}

test('AC-02 character mode reads each letter while sound is on', async ({ page }) => {
  await boot(page, { soundMode: 'character' })
  await typeKeys(page, 'fa ', 3)
  expect((await audio(page)).spoken).toEqual(['f', 'a'])
})

test('AC-02 word mode reads the finished word while sound is on', async ({ page }) => {
  await boot(page, { soundMode: 'word' })
  await typeKeys(page, 'fa ', 3)
  expect((await audio(page)).spoken).toEqual(['fa'])
})

test('AC-03 the sound button stops the voice without another key', async ({ page }) => {
  await boot(page, { soundMode: 'word' })
  await typeKeys(page, 'fa', 2)
  const before = await audio(page)
  expect(before.spoken).toEqual(['fa'])
  await toggleSound(page, false)
  await expect.poll(async () => (await audio(page)).cancels).toBeGreaterThan(before.cancels)
  expect((await audio(page)).spoken).toEqual(before.spoken)
})

test('AC-04 the voice comes back in the same mode after unmuting', async ({ page }) => {
  await boot(page, { soundMode: 'character' })
  await typeKeys(page, 'f', 1)
  expect((await audio(page)).spoken).toEqual(['f'])
  await toggleSound(page, false)
  await typeKeys(page, 'a ', 3)
  expect((await audio(page)).spoken).toEqual(['f'])
  await toggleSound(page, true)
  await typeKeys(page, 'j', 4)
  expect((await audio(page)).spoken).toEqual(['f', 'j'])
  expect((await readSettings(page)).soundMode).toBe('character')
})

test('AC-05 key effects follow the sound button from the next key', async ({ page }) => {
  await boot(page, { soundMode: 'default' })
  await typeKeys(page, 'f', 1)
  const playing = await audio(page)
  expect(playing.tones).toBeGreaterThan(0)
  await toggleSound(page, false)
  await typeKeys(page, 'a', 2)
  await typeText(page, 'q')
  await page.waitForTimeout(200)
  expect((await audio(page)).tones).toBe(playing.tones)
  await toggleSound(page, true)
  await typeKeys(page, ' ', 3)
  expect((await audio(page)).tones).toBeGreaterThan(playing.tones)
})

test('the sound button does not cut the key guide', async ({ page }) => {
  await boot(page, { soundMode: 'character', readGuide: true })
  await typeKeys(page, 'f', 1)
  await expect.poll(async () => (await audio(page)).spoken.at(-1)).toBe('Phím a, ngón út trái')
  const before = await audio(page)
  await toggleSound(page, false)
  await page.waitForTimeout(200)
  expect(await audio(page)).toEqual(before)
})
