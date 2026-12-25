import { describe, expect, it } from 'vitest'
import { isImeInput } from '../ime-detect'

describe('isImeInput', () => {
  it.each(['â', 'đ', 'Đ', 'ế', 'ươ', 'èo', '\u0301'])(
    'TLX-05 flags the accented text %s',
    (data) => {
      expect(isImeInput({ data, inputType: 'insertText', isComposing: false })).toBe(true)
      expect(isImeInput({ data: data.normalize('NFD') })).toBe(true)
    },
  )

  it('TLX-05 flags composition even for a plain letter', () => {
    expect(isImeInput({ data: 'a', isComposing: true })).toBe(true)
    expect(isImeInput({ data: 'a', inputType: 'insertCompositionText' })).toBe(true)
  })

  it.each(['a', 'z', 'A', ' ', '\u00a0', '\u200b', '5', '?', '', null, undefined])(
    'TLX-05 lets %j through',
    (data) => {
      expect(isImeInput({ data, inputType: 'insertText', isComposing: false })).toBe(false)
    },
  )

  it('TLX-05 lets a plain backspace through', () => {
    expect(isImeInput({ data: null, inputType: 'deleteContentBackward' })).toBe(false)
  })
})
