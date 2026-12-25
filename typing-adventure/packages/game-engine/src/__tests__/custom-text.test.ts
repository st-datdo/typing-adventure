import { describe, expect, it } from 'vitest'
import { cleanCustomText, getCustomTextInfo } from '../custom-text'
import { createStateFromCustomText } from '../engine'
import { LESSONS } from '../words'

const ALL_MARKS =
  'À á ả ã ạ Ằ ắ ẳ ẵ ặ Ầ ấ ẩ ẫ ậ È é ẻ ẽ ẹ Ề ế ể ễ ệ Ì í ỉ ĩ ị Ò ó ỏ õ ọ Ồ ố ổ ỗ ộ Ờ ớ ở ỡ ợ Ù ú ủ ũ ụ Ừ ứ ử ữ ự Ỳ ý ỷ ỹ ỵ Đ đ ă â ê ô ơ ư'

const lessonSymbols = [
  ...new Set(LESSONS.flatMap((l) => [l.chars, ...(l.drills ?? [])]).join('')),
].filter((ch) => /[!-~]/.test(ch) && !/[a-z]/i.test(ch))

describe('cleanCustomText', () => {
  it.each([
    ['Con mèo ngồi trên mái nhà', 'con meo ngoi tren mai nha'],
    ['Đi đâu đó', 'di dau do'],
  ])('AC-01 types %s without marks', (input, expected) => {
    expect(createStateFromCustomText(input, 'easy').text).toBe(expected)
  })

  it.each([
    ['12+7=19', '12+7=19'],
    ['hi, bạn.', 'hi, ban.'],
  ])('AC-02 keeps digits and punctuation in %s', (input, expected) => {
    expect(createStateFromCustomText(input, 'easy').text).toBe(expected)
  })

  it('AC-02 keeps every digit and symbol taught in LESSONS', () => {
    expect(lessonSymbols).toEqual(expect.arrayContaining(['0', '9', ';', '"', '@', '*']))
    for (const ch of lessonSymbols) expect(cleanCustomText(`a${ch}b`)).toBe(`a${ch}b`)
  })

  it('AC-02 turns typographic punctuation into plain keys', () => {
    expect(cleanCustomText('“a” „b” ‘c’ d–e—f…')).toBe('"a" "b" \'c\' d-e-f...')
  })

  it('AC-02 drops symbols that no lesson teaches', () => {
    expect(cleanCustomText('a(b) #c 5%')).toBe('ab c 5')
  })

  it('AC-03 gives the same result for NFC and NFD input', () => {
    const nfc = cleanCustomText(ALL_MARKS.normalize('NFC'))
    expect(cleanCustomText(ALL_MARKS.normalize('NFD'))).toBe(nfc)
    expect(nfc).toMatch(/^[aeiouyd]( [aeiouyd])*$/)
    expect(nfc.split(' ')).toHaveLength(ALL_MARKS.split(' ').length)
  })

  it.each([
    [' ab cd ', 'ab cd'],
    ['🐱 hi 🐱 ban 🐱', 'hi ban'],
    ['ab\n\tcd', 'ab cd'],
  ])('AC-06 leaves no extra spaces in %j', (input, expected) => {
    expect(cleanCustomText(input)).toBe(expected)
  })

  it('gives the same result when run twice', () => {
    for (const s of [ALL_MARKS, '🐱 “Mèo” – 12+7=19… 🐱']) {
      expect(cleanCustomText(cleanCustomText(s))).toBe(cleanCustomText(s))
    }
  })
})

describe('getCustomTextInfo', () => {
  it.each(['', '   ', '🐱🎉', 'a', ' é '])('AC-04 cannot start with %j', (input) => {
    expect(getCustomTextInfo(input).canStart).toBe(false)
  })

  it.each(['123', 'ab'])('AC-04 can start with %j', (input) => {
    expect(getCustomTextInfo(input)).toMatchObject({ text: input, canStart: true })
  })

  it('AC-05 counts zero words in an empty text', () => {
    expect(getCustomTextInfo('🐱')).toEqual({
      text: '',
      wordCount: 0,
      charCount: 0,
      canStart: false,
    })
  })

  it('AC-05 counts what will be typed', () => {
    const input = 'Mèo 🐱 con'
    const info = getCustomTextInfo(input)
    const state = createStateFromCustomText(input, 'easy')
    expect(info).toEqual({ text: 'meo con', wordCount: 2, charCount: 7, canStart: true })
    expect(info.text).toBe(state.text)
    expect(info.wordCount).toBe(state.wordBoundaries.length)
  })
})
