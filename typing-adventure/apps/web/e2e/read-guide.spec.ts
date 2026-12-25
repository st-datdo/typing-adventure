import { expect, test, type Page } from '@playwright/test'
import { startCustomText } from './helpers/hf'
import { readSettings, seedSettings, typeText } from './helpers/kr'

interface Spoken {
  text: string
  lang: string
}

interface SpeechLog {
  spoken: Spoken[]
  cancels: number
  queue: number
  maxQueue: number
}

interface FakeWindow {
  __speech: SpeechLog & { setVoices: (langs: string[]) => void }
}

async function fakeSpeech(page: Page, langs: string[]) {
  await page.addInitScript((initial) => {
    const toVoices = (list: string[]) =>
      list.map((lang) => ({ lang, name: lang, localService: true, default: false }))
    let voices = toVoices(initial)
    const events = new EventTarget()
    const queue: unknown[] = []
    const log = {
      spoken: [] as { text: string; lang: string }[],
      cancels: 0,
      queue: 0,
      maxQueue: 0,
      setVoices(list: string[]) {
        voices = toVoices(list)
        events.dispatchEvent(new Event('voiceschanged'))
      },
    }
    class Utterance {
      lang = ''
      rate = 1
      pitch = 1
      voice: unknown = null
      constructor(public text: string) {}
    }
    const synth = {
      getVoices: () => voices,
      speak(u: Utterance) {
        queue.push(u)
        log.spoken.push({ text: u.text, lang: u.lang })
        log.queue = queue.length
        log.maxQueue = Math.max(log.maxQueue, queue.length)
      },
      cancel() {
        queue.length = 0
        log.queue = 0
        log.cancels++
      },
      addEventListener: events.addEventListener.bind(events),
      removeEventListener: events.removeEventListener.bind(events),
    }
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: Utterance,
      configurable: true,
    })
    Object.assign(window, { __speech: log })
  }, langs)
}

const speech = (page: Page): Promise<SpeechLog> =>
  page.evaluate(() => {
    const { spoken, cancels, queue, maxQueue } = (window as unknown as FakeWindow).__speech
    return { spoken: [...spoken], cancels, queue, maxQueue }
  })

const setVoices = (page: Page, langs: string[]) =>
  page.evaluate((list) => (window as unknown as FakeWindow).__speech.setVoices(list), langs)

async function boot(
  page: Page,
  settings: Record<string, unknown> = {},
  { voices = ['vi-VN', 'en-US'], text = 'fa jk' } = {},
) {
  await fakeSpeech(page, voices)
  await seedSettings(page, {
    ageGroup: 'big',
    lang: 'vi',
    postureSeen: true,
    soundEnabled: false,
    effectsLevel: 'few',
    errorMode: 'block',
    readGuide: true,
    ...settings,
  })
  await page.goto('/')
  await page.locator('.word-display .char').first().waitFor()
  await startCustomText(page, text)
}

async function typeAndCollect(page: Page, text: string) {
  const before = (await speech(page)).spoken.length
  await typeText(page, text)
  await expect(page.locator('.word-display .char').nth(text.length)).toHaveClass(/char--active/)
  return (await speech(page)).spoken.slice(before)
}

async function openMenu(page: Page) {
  await page.getByRole('button', { name: 'Menu' }).click()
  await expect(page.locator('.side-nav--open')).toBeVisible()
}

async function openSettings(page: Page) {
  await openMenu(page)
  await page
    .locator('.side-nav-actions')
    .getByRole('button', { name: /Cài đặt/ })
    .click()
  await expect(page.getByRole('dialog')).toBeVisible()
}

async function closeOverlays(page: Page) {
  await page.getByRole('dialog').getByRole('button', { name: 'Đóng' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  if (await page.locator('.side-nav--open').count()) {
    await page.locator('.side-nav').getByRole('button', { name: 'Đóng' }).click()
  }
  await expect(page.locator('.side-nav--open')).toHaveCount(0)
  await page.locator('.hidden-input').focus()
}

const group = (page: Page) => page.getByRole('group', { name: 'Trợ năng' })
const guideSwitch = (page: Page) => group(page).getByRole('checkbox', { name: 'Đọc hướng dẫn gõ' })
const toggleGuide = (page: Page) =>
  group(page)
    .locator('label.ta-toggle', { has: page.getByRole('checkbox', { name: 'Đọc hướng dẫn gõ' }) })
    .click()

async function expectStopped(page: Page, before: SpeechLog) {
  await expect.poll(async () => (await speech(page)).queue).toBe(0)
  await page.waitForTimeout(300)
  const after = await speech(page)
  expect(after.cancels).toBeGreaterThan(before.cancels)
  expect(after.queue).toBe(0)
  expect(after.spoken).toHaveLength(before.spoken.length)
}

test('AC-01 AC-07 the switch starts off and survives a reload', async ({ page }) => {
  await boot(page, { readGuide: undefined })
  expect((await speech(page)).spoken).toEqual([])
  await openSettings(page)
  await expect(guideSwitch(page)).not.toBeChecked()
  await toggleGuide(page)
  await expect(guideSwitch(page)).toBeChecked()
  await page.reload()
  await page.locator('.word-display .char').first().waitFor()
  expect((await readSettings(page)).readGuide).toBe(true)
  await openSettings(page)
  await expect(guideSwitch(page)).toBeChecked()
})

test('AC-01 AC-03 fast typing reads one sentence per position with sound off', async ({ page }) => {
  await boot(page)
  expect((await speech(page)).spoken.at(-1)).toEqual({
    text: 'Phím f, ngón trỏ trái',
    lang: 'vi-VN',
  })
  expect(await typeAndCollect(page, 'fa j')).toEqual([
    { text: 'Phím a, ngón út trái', lang: 'vi-VN' },
    { text: 'Phím cách, ngón cái', lang: 'vi-VN' },
    { text: 'Phím j, ngón trỏ phải', lang: 'vi-VN' },
    { text: 'Phím k, ngón giữa phải', lang: 'vi-VN' },
  ])
  const log = await speech(page)
  expect(log.maxQueue).toBe(1)
  expect(log.queue).toBe(1)
})

test('AC-03 follows the English setting and repeats doubled letters', async ({ page }) => {
  await boot(page, { lang: 'en' }, { text: 'ffa' })
  expect(await typeAndCollect(page, 'f')).toEqual([
    { text: 'f key, left index finger', lang: 'en-US' },
  ])
})

test('AC-03 a wrong key in block mode is not read again', async ({ page }) => {
  await boot(page)
  const before = await speech(page)
  await typeText(page, 'q')
  await page.waitForTimeout(300)
  expect((await speech(page)).spoken).toEqual(before.spoken)
})

test('AC-03 restarting before the first key reads the same key again', async ({ page }) => {
  await boot(page)
  const before = await speech(page)
  await page.getByRole('button', { name: 'Chơi lại từ đầu' }).click()
  await expect.poll(async () => (await speech(page)).spoken.length).toBe(before.spoken.length + 1)
  const after = await speech(page)
  expect(after.spoken.at(-1)?.text).toBe('Phím f, ngón trỏ trái')
  expect(after.queue).toBe(1)
})

test('AC-02 a mistake that must be erased reads the Backspace key', async ({ page }) => {
  await boot(page, { errorMode: 'fix1' })
  await typeText(page, 'q')
  await expect
    .poll(async () => (await speech(page)).spoken.at(-1)?.text)
    .toBe('Phím xoá, ngón út phải')
  await page.keyboard.press('Backspace')
  await expect
    .poll(async () => (await speech(page)).spoken.at(-1)?.text)
    .toBe('Phím f, ngón trỏ trái')
})

for (const soundMode of ['character', 'word']) {
  test(`AC-04 the guide replaces the ${soundMode} voice`, async ({ page }) => {
    await boot(page, { soundMode })
    const spoken = await typeAndCollect(page, 'fa ')
    expect(spoken).toHaveLength(3)
    for (const { text } of spoken) expect(text).toMatch(/^Phím /)
  })
}

test('AC-04 letters and words are read as before when the guide is off', async ({ page }) => {
  await boot(page, { readGuide: false, soundMode: 'character' })
  expect(await typeAndCollect(page, 'fa')).toEqual([
    { text: 'f', lang: 'en-US' },
    { text: 'a', lang: 'en-US' },
  ])
})

test('AC-04 words are read as before when the guide is off', async ({ page }) => {
  await boot(page, { readGuide: false, soundMode: 'word' })
  expect(await typeAndCollect(page, 'fa ')).toEqual([{ text: 'fa', lang: 'en-US' }])
})

test('AC-04 letters are still read when the Vietnamese voice is missing', async ({ page }) => {
  await boot(page, { soundMode: 'character' }, { voices: ['en-US'] })
  expect(await typeAndCollect(page, 'fa')).toEqual([
    { text: 'f', lang: 'en-US' },
    { text: 'a', lang: 'en-US' },
  ])
})

test('AC-05 a missing voice is explained until the voices arrive', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (e) => errors.push(e))
  await boot(page, {}, { voices: [] })
  expect(await typeAndCollect(page, 'fa')).toEqual([])
  await openSettings(page)
  const notice = group(page).getByText(/chưa có giọng đọc tiếng Việt/)
  await expect(notice).toBeVisible()
  await setVoices(page, ['vi-VN'])
  await expect(notice).toHaveCount(0)
  await closeOverlays(page)
  await expect
    .poll(async () => (await speech(page)).spoken.at(-1)?.text)
    .toBe('Phím cách, ngón cái')
  expect(errors).toEqual([])
})

test('AC-06 opening the menu and Settings stops the voice', async ({ page }) => {
  await boot(page)
  await typeAndCollect(page, 'f')
  const before = await speech(page)
  expect(before.queue).toBe(1)
  await openMenu(page)
  await expectStopped(page, before)
  await page
    .locator('.side-nav-actions')
    .getByRole('button', { name: /Cài đặt/ })
    .click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expectStopped(page, before)
})

test('AC-06 opening a panel straight from the game stops the voice', async ({ page }) => {
  await boot(page)
  const before = await speech(page)
  expect(before.queue).toBe(1)
  await page.locator('.btn-custom-text').click()
  await expect(page.locator('.ta-textarea')).toBeVisible()
  await expectStopped(page, before)
})

test('AC-06 finishing the game stops the voice', async ({ page }) => {
  await boot(page)
  await typeAndCollect(page, 'fa j')
  const before = await speech(page)
  await typeText(page, 'k')
  await expect(page.locator('.celebration-content')).toBeVisible()
  await expectStopped(page, before)
})

test('AC-06 leaving through a link on the game screen stops the voice', async ({ page }) => {
  await boot(page)
  const before = await speech(page)
  expect(before.queue).toBe(1)
  await page.locator('.guest-banner a').click()
  await page.waitForURL('**/login')
  await expectStopped(page, before)
})

test('AC-06 leaving through the menu reads nothing new', async ({ page }) => {
  await boot(page)
  const before = await speech(page)
  await openMenu(page)
  await page.locator('.side-nav a[href="/typing-test"]').click()
  await page.waitForURL('**/typing-test')
  await expectStopped(page, before)
})

test('AC-06 nothing is read after the switch is turned off', async ({ page }) => {
  await boot(page)
  await openSettings(page)
  await toggleGuide(page)
  await expect(guideSwitch(page)).not.toBeChecked()
  await closeOverlays(page)
  expect(await typeAndCollect(page, 'fa')).toEqual([])
  expect((await speech(page)).queue).toBe(0)
})
