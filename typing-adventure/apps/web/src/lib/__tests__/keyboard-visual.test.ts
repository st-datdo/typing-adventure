import { describe, expect, it } from 'vitest'
import {
  addKey,
  clearFlash,
  keyClassName,
  removeKey,
  setFlash,
  type FlashMap,
} from '../keyboard-visual'

describe('pressed keys', () => {
  it('AC-03 addKey returns the same Set when the key is already held', () => {
    const held = new Set(['a'])
    expect(addKey(held, 'a')).toBe(held)
  })

  it('AC-04 addKey returns a new Set and leaves the input alone', () => {
    const held = new Set(['a'])
    const next = addKey(held, 'b')
    expect(next).not.toBe(held)
    expect([...next]).toEqual(['a', 'b'])
    expect([...held]).toEqual(['a'])
  })

  it('AC-04 removeKey returns the same Set when the key is not held', () => {
    const held = new Set(['a'])
    expect(removeKey(held, 'b')).toBe(held)
  })

  it('AC-04 removeKey returns a new Set and leaves the input alone', () => {
    const held = new Set(['a', 'b'])
    const next = removeKey(held, 'a')
    expect(next).not.toBe(held)
    expect([...next]).toEqual(['b'])
    expect([...held]).toEqual(['a', 'b'])
  })
})

describe('flashing keys', () => {
  it('AC-04 setFlash returns the same map for the same type', () => {
    const flashes: FlashMap = { a: 'correct' }
    expect(setFlash(flashes, 'a', 'correct')).toBe(flashes)
  })

  it('AC-04 setFlash returns a new map for a new key or another type', () => {
    const flashes: FlashMap = { a: 'correct' }
    expect(setFlash(flashes, 'b', 'wrong')).toEqual({ a: 'correct', b: 'wrong' })
    expect(setFlash(flashes, 'a', 'wrong')).toEqual({ a: 'wrong' })
    expect(flashes).toEqual({ a: 'correct' })
  })

  it('AC-04 clearFlash returns the same map when the key is not flashing', () => {
    const flashes: FlashMap = { a: 'correct' }
    expect(clearFlash(flashes, 'b')).toBe(flashes)
  })

  it('AC-04 clearFlash returns a new map and leaves the input alone', () => {
    const flashes: FlashMap = { a: 'correct', b: 'wrong' }
    expect(clearFlash(flashes, 'a')).toEqual({ b: 'wrong' })
    expect(flashes).toEqual({ a: 'correct', b: 'wrong' })
  })
})

describe('AC-04 keyClassName', () => {
  it.each([
    ['plain', { finger: 'left-pinky' }, 'key key--finger-left-pinky'],
    ['special', { cls: 'space', finger: 'thumb' }, 'key key--space key--finger-thumb'],
    [
      'highlighted',
      { finger: 'left-index', highlighted: true },
      'key key--finger-left-index key--highlight',
    ],
    ['pressed', { finger: 'left-index', pressed: true }, 'key key--finger-left-index key--pressed'],
    [
      'correct',
      { finger: 'left-index', flash: 'correct' },
      'key key--finger-left-index key--correct',
    ],
    ['wrong', { finger: 'left-index', flash: 'wrong' }, 'key key--finger-left-index key--wrong'],
    [
      'everything at once',
      { cls: 'enter', finger: 'right-pinky', highlighted: true, pressed: true, flash: 'wrong' },
      'key key--enter key--finger-right-pinky key--highlight key--pressed key--wrong',
    ],
    [
      'numpad',
      { cls: 'num-tall', finger: 'right-pinky', highlighted: true, numpad: true },
      'key numpad-key key--num-tall key--finger-right-pinky key--highlight',
    ],
  ] as const)('%s', (_name, options, expected) => {
    expect(keyClassName(options)).toBe(expected)
  })
})
