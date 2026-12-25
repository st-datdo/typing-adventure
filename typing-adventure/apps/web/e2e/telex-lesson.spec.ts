import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { seedSettings, textToType, typeText } from './helpers/kr'

interface Spoken {
  text: string
  lang: string
}

const openLesson = async (page: Page, name: RegExp, settings: Record<string, unknown> = {}) => {
  await seedSettings(page, {
    ageGroup: 'kid',
    lang: 'vi',
    postureSeen: true,
    wordCount: 3,
    ...settings,
  })
  await page.goto('/')
  await page.locator('.word-display .char').first().waitFor()
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('radio', { name: /Bài học/ }).click()
  await page.getByRole('radio', { name }).click()
  await page.keyboard.press('Escape')
  await page.locator('.lesson-intro .intro-start').click()
  await expect(page.locator('.lesson-intro')).toHaveCount(0)
  await expect(page.locator('.hidden-input')).toBeFocused()
}

const fakeSpeech = (page: Page, voiceLangs: string[]) =>
  page.addInitScript((langs) => {
    const spoken: { text: string; lang: string }[] = []
    class FakeUtterance {
      text: string
      lang = ''
      constructor(text: string) {
        this.text = text
      }
    }
    const voices = langs.map((lang) => ({ lang, localService: true, name: lang }))
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: FakeUtterance })
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => voices,
        addEventListener: () => {},
        cancel: () => {},
        speak: (u: FakeUtterance) => spoken.push({ text: u.text, lang: u.lang }),
      },
    })
    Object.assign(window, { spoken })
  }, voiceLangs)

const spokenBy = (page: Page) =>
  page.evaluate(() => (window as unknown as { spoken: Spoken[] }).spoken)

const expectPerfectResult = async (page: Page) => {
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('100%')
}

test.describe('Telex lessons', () => {
  test('TLX-03 the prompt follows the keys and moves to the next word', async ({ page }) => {
    await openLesson(page, /Telex 3/)
    const [first, second] = (await textToType(page)).split(/\s/)
    const active = page.locator('.telex-key--active')
    const word = page.locator('.telex-word')
    const firstWord = await word.textContent()
    for (const ch of `${first} `) {
      await expect(active).toHaveAttribute('data-key', ch)
      await expect(page.locator('.keyboard .key--highlight')).toHaveAttribute('data-key', ch)
      await expect(word).toHaveText(firstWord!)
      await typeText(page, ch)
    }
    await expect(active).toHaveAttribute('data-key', second[0])
    expect((await page.locator('.telex-key').allTextContents()).join('')).toContain(second)
  })

  test('TLX-04 typing every key gives 100% and no notice', async ({ page }) => {
    await openLesson(page, /Telex 1/)
    await typeText(page, (await textToType(page)).replace(/\s/g, ' '))
    await expectPerfectResult(page)
    await expect(page.locator('.ime-notice')).toHaveCount(0)
  })

  test('TLX-05 an accented character opens the notice and costs nothing', async ({ page }) => {
    await openLesson(page, /Telex 1/)
    await typeText(page, (await textToType(page)).slice(0, 1))
    await page.evaluate(() => {
      const input = document.querySelector<HTMLInputElement>('.hidden-input')!
      for (const data of ['â', 'q', 'x']) {
        input.dispatchEvent(
          new InputEvent('input', { data, inputType: 'insertText', bubbles: true }),
        )
      }
    })
    await expect(page.locator('.ime-notice')).toBeVisible()
    await typeText(page, 'qz x')
    await page.keyboard.press('Enter')
    await expect(page.locator('.ime-notice')).toBeVisible()
    await expect(page.locator('.char--correct')).toHaveCount(1)
    await expect(page.locator('.char--wrong')).toHaveCount(0)
    await expect(page.locator('.keyboard .key--wrong')).toHaveCount(0)

    await page.locator('.ime-notice button').click()
    await expect(page.locator('.ime-notice')).toHaveCount(0)
    await expect(page.locator('.char--correct')).toHaveCount(0)
    await expect(page.locator('.telex-word')).toBeVisible()
    await typeText(page, (await textToType(page)).replace(/\s/g, ' '))
    await expectPerfectResult(page)
  })

  test('TLX-05 inserted accented text opens the notice', async ({ page }) => {
    await openLesson(page, /Telex 2/)
    await page.keyboard.insertText('â')
    await expect(page.locator('.ime-notice')).toBeVisible()
    await expect(page.locator('.char--correct, .char--wrong')).toHaveCount(0)
  })

  test('TLX-05 a composition opens the notice before any key counts', async ({ page }) => {
    await openLesson(page, /Telex 2/)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Input.imeSetComposition', { text: 'q', selectionStart: 1, selectionEnd: 1 })
    await expect(page.locator('.ime-notice')).toBeVisible()
    await expect(page.locator('.char--correct, .char--wrong')).toHaveCount(0)
    await page.locator('.ime-notice button').click()
    await expect(page.locator('.hidden-input')).toBeFocused()
    await typeText(page, (await textToType(page)).replace(/\s/g, ' '))
    await expectPerfectResult(page)
  })

  test('TLX-05 a normal lesson never shows the notice', async ({ page }) => {
    await openLesson(page, /Top Row/)
    await expect(page.locator('.telex-prompt')).toHaveCount(0)
    await page.keyboard.insertText('â')
    await expect(page.locator('.ime-notice')).toHaveCount(0)
  })

  test('TLX-07 reads the accented word with a Vietnamese voice', async ({ page }) => {
    await fakeSpeech(page, ['en-US', 'vi-VN'])
    await openLesson(page, /Telex 3/, { soundMode: 'word' })
    const word = await page.locator('.telex-word').textContent()
    await typeText(page, (await textToType(page)).split(/\s/)[0])
    await expect.poll(() => spokenBy(page)).toEqual([{ text: word, lang: 'vi-VN' }])
  })

  test('TLX-07 stays silent without a Vietnamese voice', async ({ page }) => {
    await fakeSpeech(page, ['en-US'])
    await openLesson(page, /Telex 3/, { soundMode: 'word' })
    await typeText(page, (await textToType(page)).split(/\s/)[0])
    await expect(page.locator('.telex-key--active')).toHaveAttribute('data-key', ' ')
    expect(await spokenBy(page)).toEqual([])
  })

  test('TLX-07 normal lessons still read English', async ({ page }) => {
    await fakeSpeech(page, ['en-US', 'vi-VN'])
    await openLesson(page, /Top Row/, { soundMode: 'word' })
    const [first] = (await textToType(page)).split(/\s/)
    await typeText(page, first)
    await expect.poll(() => spokenBy(page)).toEqual([{ text: first, lang: 'en-US' }])
  })
})
