import { describe, expect, it } from 'vitest'
import { BOOT_SCRIPT } from '../boot-script'

function boot(raw: string | null | (() => never)) {
  const attrs: Record<string, string> = {}
  const localStorage = {
    getItem: (key: string) => {
      if (typeof raw === 'function') return raw()
      return key === 'typingAdventure_settings' ? raw : null
    },
  }
  const document = {
    documentElement: {
      setAttribute: (name: string, value: string) => {
        attrs[name] = value
      },
    },
  }
  new Function('localStorage', 'document', BOOT_SCRIPT)(localStorage, document)
  return attrs
}

const saved = (state: unknown, version = 1) => JSON.stringify({ state, version })

describe('BOOT_SCRIPT readable font', () => {
  it('RF-04 sets data-font when readableFont is true', () => {
    expect(boot(saved({ readableFont: true }))).toEqual({
      'data-theme': 'light',
      'data-font': 'readable',
    })
  })

  it.each([
    ['false', { readableFont: false }],
    ['the string true', { readableFont: 'true' }],
    ['the number 1', { readableFont: 1 }],
    ['null', { readableFont: null }],
    ['missing', {}],
  ])('RF-04 leaves data-font unset when readableFont is %s', (_name, state) => {
    expect(boot(saved(state))).toEqual({ 'data-theme': 'light' })
  })

  it('RF-04 survives broken or unavailable storage without touching the page', () => {
    expect(boot('{oops')).toEqual({})
    expect(
      boot(() => {
        throw new Error('denied')
      }),
    ).toEqual({})
  })
})

describe('BOOT_SCRIPT theme', () => {
  it.each([
    ['dark', 'dark'],
    ['colorful', 'colorful'],
    ['light', 'light'],
    ['neon', 'light'],
    [undefined, 'light'],
  ])('RF-04 theme %s boots as %s', (theme, expected) => {
    expect(boot(saved({ theme }))).toEqual({ 'data-theme': expected })
    expect(boot(saved({ theme, readableFont: true }))).toEqual({
      'data-theme': expected,
      'data-font': 'readable',
    })
  })

  it('RF-04 version 0 or missing falls back to light', () => {
    expect(boot(saved({ theme: 'dark' }, 0))).toEqual({ 'data-theme': 'light' })
    expect(boot(JSON.stringify({ state: { theme: 'dark' } }))).toEqual({ 'data-theme': 'light' })
  })

  it.each([[null], ['null'], ['{}']])('RF-04 storage %s boots as light', (raw) => {
    expect(boot(raw)).toEqual({ 'data-theme': 'light' })
  })
})
