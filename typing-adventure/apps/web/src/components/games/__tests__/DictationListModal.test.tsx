import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { en, t, vi as viText } from '@typing-adventure/i18n'
import type { Lang } from '@typing-adventure/game-engine'
import { DictationListModal } from '../DictationListModal'

const noop = () => {}

const render = (lang: Lang, initialText?: string) =>
  renderToStaticMarkup(
    <DictationListModal lang={lang} initialText={initialText} onSave={noop} onClose={noop} />,
  )

const counter = (html: string) => /role="status"[^>]*>([^<]*)</.exec(html)?.[1]
const saveButton = (html: string) => /<button[^>]*ui-btn--go[^>]*>[^<]*<\/button>/.exec(html)?.[0]

const letters = 'abcdefghijklmnopqrstuvwxyz'
const manyWords = Array.from(
  { length: 35 },
  (_, i) => `w${letters[Math.floor(i / 26)]}${letters[i % 26]}`,
)

describe('DictationListModal', () => {
  it.each([
    ['vi', 'Danh sách từ tiếng Anh', 'Ví dụ: cat, dog, school', 'không dấu'],
    ['en', 'English word list', 'e.g. cat, dog, school', 'no accents'],
  ] as const)('AC-01 explains the English word list in %s', (lang, title, placeholder, noMarks) => {
    const html = render(lang)
    const label = /<label[^>]*for="dictation-list-text"[^>]*>([^<]*)</.exec(html)?.[1]
    expect(html).toMatch(new RegExp(`<h2[^>]*id="dictation-list-title"[^>]*>[^<]*${title}`))
    expect(html).toContain('aria-labelledby="dictation-list-title"')
    expect(html).toContain(`placeholder="${placeholder}"`)
    expect(label).toContain('30')
    expect(label).toContain('a-z')
    expect(label).toContain(noMarks)
    for (const key of ['customTitle', 'customDesc', 'customPlaceholder', 'customStart'] as const) {
      expect(html).not.toContain(t(lang, key))
    }
  })

  it.each([
    ['vi', 'Lưu danh sách'],
    ['en', 'Save list'],
  ] as const)('AC-02 labels the confirm button in %s', (lang, label) => {
    expect(saveButton(render(lang))).toContain(`>${label}<`)
  })

  it('AC-03 counts only the words the game will use', () => {
    const html = render('vi', 'Cat, dog CAT cá x2y sun')
    expect(counter(html)).toBe('3/30 từ')
    expect(saveButton(html)).not.toContain('disabled')
    expect(counter(render('en', 'Cat, dog CAT cá x2y sun'))).toBe('3/30 words')
  })

  it('AC-03 caps the counter at 30', () => {
    expect(new Set(manyWords).size).toBe(35)
    expect(counter(render('vi', manyWords.join(' ')))).toBe('30/30 từ')
  })

  it.each(['vi', 'en'] as const)('AC-04 warns and locks save without valid words in %s', (lang) => {
    const html = render(lang, 'mèo chó')
    expect(html).toContain(t(lang, 'gameDictationListEmpty'))
    expect(counter(html)).toMatch(/^0\/30/)
    expect(saveButton(html)).toContain('disabled=""')
  })

  it.each([undefined, '  \n '])('AC-04 locks save without a warning when blank (%j)', (text) => {
    const html = render('vi', text)
    expect(html).not.toContain(t('vi', 'gameDictationListEmpty'))
    expect(saveButton(html)).toContain('disabled=""')
  })

  it('AC-05 starts from the saved list', () => {
    expect(render('vi', 'cat, dog, school')).toMatch(/<textarea[^>]*>cat, dog, school<\/textarea>/)
  })

  it('AC-07 has every new key in both languages', () => {
    for (const key of [
      'customCount',
      'gameDictationListTitle',
      'gameDictationListDesc',
      'gameDictationListPlaceholder',
      'gameDictationListCounter',
      'gameDictationListSave',
    ] as const) {
      expect(viText[key]).toBeTruthy()
      expect(en[key]).toBeTruthy()
    }
  })
})
