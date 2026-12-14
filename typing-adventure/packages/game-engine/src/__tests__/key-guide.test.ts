import { beforeEach, describe, expect, it, vi } from 'vitest'

const load = () => import('../keyboard')

beforeEach(() => {
  vi.resetModules()
})

describe('getKeyGuide main keyboard', () => {
  it('NUM-03 shifted symbols use the base key finger and the opposite Shift', async () => {
    const { getKeyGuide } = await load()
    expect(getKeyGuide('@')).toEqual({
      key: '2',
      finger: 'left-ring',
      shiftKey: 'ShiftRight',
      zone: 'main',
    })
    expect(getKeyGuide(':')).toEqual({
      key: ';',
      finger: 'right-pinky',
      shiftKey: 'ShiftLeft',
      zone: 'main',
    })
    expect(getKeyGuide('?')).toEqual({
      key: '/',
      finger: 'right-pinky',
      shiftKey: 'ShiftLeft',
      zone: 'main',
    })
    expect(getKeyGuide('+')).toEqual({
      key: '=',
      finger: 'right-pinky',
      shiftKey: 'ShiftLeft',
      zone: 'main',
    })
    expect(getKeyGuide('!')).toEqual({
      key: '1',
      finger: 'left-pinky',
      shiftKey: 'ShiftRight',
      zone: 'main',
    })
    expect(getKeyGuide('"')).toEqual({
      key: "'",
      finger: 'right-pinky',
      shiftKey: 'ShiftLeft',
      zone: 'main',
    })
  })

  it('NUM-03 uppercase letters need the opposite Shift', async () => {
    const { getKeyGuide } = await load()
    expect(getKeyGuide('A')).toEqual({
      key: 'a',
      finger: 'left-pinky',
      shiftKey: 'ShiftRight',
      zone: 'main',
    })
    expect(getKeyGuide('J')).toEqual({
      key: 'j',
      finger: 'right-index',
      shiftKey: 'ShiftLeft',
      zone: 'main',
    })
  })

  it('NUM-03 unshifted keys have no Shift', async () => {
    const { getKeyGuide } = await load()
    expect(getKeyGuide('5')).toEqual({
      key: '5',
      finger: 'left-index',
      shiftKey: null,
      zone: 'main',
    })
    expect(getKeyGuide(';')).toEqual({
      key: ';',
      finger: 'right-pinky',
      shiftKey: null,
      zone: 'main',
    })
  })

  it('NUM-03 keys outside the layout return null', async () => {
    const { getKeyGuide } = await load()
    expect(getKeyGuide('é')).toBeNull()
  })
})

describe('getKeyGuide numpad', () => {
  const NUMPAD_FINGERS: [string, string][] = [
    ['NumLock', 'right-index'],
    ['7', 'right-index'],
    ['4', 'right-index'],
    ['1', 'right-index'],
    ['/', 'right-middle'],
    ['8', 'right-middle'],
    ['5', 'right-middle'],
    ['2', 'right-middle'],
    ['*', 'right-ring'],
    ['9', 'right-ring'],
    ['6', 'right-ring'],
    ['3', 'right-ring'],
    ['.', 'right-ring'],
    ['-', 'right-pinky'],
    ['+', 'right-pinky'],
    ['Enter', 'right-pinky'],
    ['0', 'thumb'],
  ]

  it('NUM-04 maps numpad keys to the right hand, thumb on 0', async () => {
    const { getKeyGuide } = await load()
    for (const [key, finger] of NUMPAD_FINGERS) {
      expect(getKeyGuide(key, 'numpad'), key).toEqual({
        key,
        finger,
        shiftKey: null,
        zone: 'numpad',
      })
    }
  })

  it('NUM-04 the same digit keeps its number-row finger on the main keypad', async () => {
    const { getKeyGuide } = await load()
    expect(getKeyGuide('4', 'main')).toEqual({
      key: '4',
      finger: 'left-index',
      shiftKey: null,
      zone: 'main',
    })
    expect(getKeyGuide('4')?.finger).toBe('left-index')
  })

  it('NUM-04 NUMPAD_ROWS lists the 17 numpad keys with their fingers', async () => {
    const { NUMPAD_ROWS } = await load()
    const flat = NUMPAD_ROWS.flat().map((k) => [k.key, k.finger] as [string, string])
    expect(flat).toHaveLength(17)
    const sortPairs = (pairs: [string, string][]) =>
      [...pairs].sort((a, b) => a[0].localeCompare(b[0]))
    expect(sortPairs(flat)).toEqual(sortPairs(NUMPAD_FINGERS))
  })
})
