import { describe, expect, it } from 'vitest'
import { KEYBOARD_ROWS, NUMPAD_ROWS } from '@typing-adventure/game-engine'
import type { Keypad, Lang } from '@typing-adventure/game-engine'
import { readGuideText } from '../read-guide'

const say = (lang: Lang, expected: string | null, keypad: Keypad = 'main') =>
  readGuideText({ expected, needsBackspace: false, keypad, lang })

describe('readGuideText', () => {
  it.each([
    ['f', 'Phím f, ngón trỏ trái', 'f key, left index finger'],
    ['5', 'Phím 5, ngón trỏ trái', '5 key, left index finger'],
    [' ', 'Phím cách, ngón cái', 'Space bar, thumb'],
    [';', 'Phím dấu chấm phẩy, ngón út phải', 'semicolon key, right pinky finger'],
    [
      'A',
      'Phím a, ngón út trái. Giữ phím Shift bằng ngón út phải',
      'a key, left pinky finger. Hold Shift with your right pinky finger',
    ],
    [
      'J',
      'Phím j, ngón trỏ phải. Giữ phím Shift bằng ngón út trái',
      'j key, right index finger. Hold Shift with your left pinky finger',
    ],
    [
      '?',
      'Phím dấu gạch chéo, ngón út phải. Giữ phím Shift bằng ngón út trái',
      'slash key, right pinky finger. Hold Shift with your left pinky finger',
    ],
  ])('AC-02 main keyboard %j', (ch, viText, enText) => {
    expect(say('vi', ch)).toBe(viText)
    expect(say('en', ch)).toBe(enText)
  })

  it.each([
    ['5', 'Bàn phím số, phím 5, ngón giữa phải', 'Number pad, 5 key, right middle finger'],
    ['0', 'Bàn phím số, phím 0, ngón cái', 'Number pad, 0 key, thumb'],
    ['*', 'Bàn phím số, phím dấu sao, ngón áp út phải', 'Number pad, star key, right ring finger'],
    ['+', 'Bàn phím số, phím dấu cộng, ngón út phải', 'Number pad, plus key, right pinky finger'],
  ])('AC-02 number pad %j', (ch, viText, enText) => {
    expect(say('vi', ch, 'numpad')).toBe(viText)
    expect(say('en', ch, 'numpad')).toBe(enText)
  })

  it('AC-02 the space bar keeps its name in a number pad lesson', () => {
    expect(say('vi', ' ', 'numpad')).toBe('Phím cách, ngón cái')
  })

  it.each(['a', null])('AC-02 asks for Backspace first when expected is %j', (expected) => {
    const args = { expected, needsBackspace: true, keypad: 'main' } as const
    expect(readGuideText({ ...args, lang: 'vi' })).toBe('Phím xoá, ngón út phải')
    expect(readGuideText({ ...args, lang: 'en' })).toBe('Backspace key, right pinky finger')
  })

  it.each([null, 'é', 'ă', '€', '\n'])('AC-02 %j has no guide', (ch) => {
    expect(say('vi', ch)).toBeNull()
    expect(say('en', ch)).toBeNull()
  })

  it('AC-02 every punctuation key has its own spoken name', () => {
    const keys = [
      ...KEYBOARD_ROWS.flat().map((k) => [k.key, 'main'] as const),
      ...NUMPAD_ROWS.flat().map((k) => [k.key, 'numpad'] as const),
    ].filter(([key]) => /^[^a-z0-9\s]$/i.test(key))
    expect(keys).toHaveLength(16)
    for (const lang of ['vi', 'en'] as const) {
      for (const [key, keypad] of keys) {
        const text = say(lang, key, keypad)!
        expect(text, `${lang} ${key}`).toMatch(/^[\p{L}\s,]+$/u)
      }
      const main = keys.filter(([, keypad]) => keypad === 'main').map(([key]) => say(lang, key))
      expect(new Set(main).size).toBe(main.length)
    }
  })
})
