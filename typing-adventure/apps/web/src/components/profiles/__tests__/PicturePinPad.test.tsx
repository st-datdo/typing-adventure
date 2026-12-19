import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { vi as viDict, en as enDict } from '@typing-adventure/i18n'
import { PicturePinPad, pinPadReducer, type PinPadState } from '../PicturePinPad'

const viText = viDict as Record<string, string>
const enText = enDict as Record<string, string>
const animalKeys = Array.from({ length: 9 }, (_, i) => `pinAnimal${i}`)

function render(lang: 'vi' | 'en' = 'vi', defaultValue = '') {
  return renderToStaticMarkup(
    <PicturePinPad lang={lang} defaultValue={defaultValue} onComplete={() => {}} />,
  )
}

function count(html: string, needle: string): number {
  return html.split(needle).length - 1
}

const empty: PinPadState = { value: '', completed: null }

describe('PicturePinPad render', () => {
  it('CP-07 renders 9 animal buttons labelled in the chosen language', () => {
    for (const lang of ['vi', 'en'] as const) {
      const dict = lang === 'vi' ? viText : enText
      const html = render(lang)
      for (const key of animalKeys) {
        expect(dict[key], `${lang}.${key}`).toBeTruthy()
        expect(html).toContain(`aria-label="${dict[key]}"`)
      }
    }
    expect(enText.pinAnimal0).not.toBe(viText.pinAnimal0)
  })

  it('CP-07 shows 4 dots and marks as filled only the picks made so far', () => {
    const none = render('vi', '')
    expect(count(none, 'data-filled=')).toBe(4)
    expect(count(none, 'data-filled="true"')).toBe(0)
    const two = render('vi', '04')
    expect(count(two, 'data-filled=')).toBe(4)
    expect(count(two, 'data-filled="true"')).toBe(2)
  })
})

describe('pinPadReducer', () => {
  it('CP-07 completes exactly once on the 4th press with the index string', () => {
    let state = empty
    const completions: string[] = []
    for (const index of [0, 4, 2, 7, 5]) {
      state = pinPadReducer(state, { type: 'press', index })
      if (state.completed) completions.push(state.completed)
    }
    expect(completions).toEqual(['0427'])
    expect(state.value).toBe('0427')
  })

  it('CP-07 the first three presses do not complete', () => {
    let state = empty
    for (const index of [8, 8, 8]) {
      state = pinPadReducer(state, { type: 'press', index })
      expect(state.completed).toBeNull()
    }
    expect(state.value).toBe('888')
  })

  it('CP-07 back removes the last pick and never completes', () => {
    let state = pinPadReducer(empty, { type: 'press', index: 1 })
    state = pinPadReducer(state, { type: 'press', index: 3 })
    state = pinPadReducer(state, { type: 'back' })
    expect(state).toEqual({ value: '1', completed: null })
    state = pinPadReducer(pinPadReducer(state, { type: 'back' }), { type: 'back' })
    expect(state).toEqual({ value: '', completed: null })
  })

  it('CP-07 ignores indexes outside 0..8', () => {
    let state = pinPadReducer(empty, { type: 'press', index: 9 })
    state = pinPadReducer(state, { type: 'press', index: -1 })
    expect(state).toEqual(empty)
  })
})
