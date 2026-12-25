import { describe, expect, it } from 'vitest'
import { SERVER_ONLY_SETTING_KEYS, pickKnownSettings, userSettingsSchema } from '../settings-schema'

describe('userSettingsSchema', () => {
  it('SS-03 strips undeclared keys and keeps the valid ones', () => {
    const parsed = userSettingsSchema.safeParse({ theme: 'light', junk: 'x' })
    expect(parsed.success).toBe(true)
    expect(parsed.data).toEqual({ theme: 'light' })
  })

  it('SS-05 declares every server-only key', () => {
    for (const key of SERVER_ONLY_SETTING_KEYS) {
      expect(userSettingsSchema.shape).toHaveProperty(key)
    }
  })
})

describe('pickKnownSettings', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['an array', [{ theme: 'dark' }]],
    ['a string', 'theme'],
    ['a number', 1],
  ])('SS-04 returns {} for %s', (_name, value) => {
    expect(pickKnownSettings(value)).toEqual({})
  })

  it('SS-04 keeps declared keys only', () => {
    expect(
      pickKnownSettings({ theme: 'dark', ageGroup: null, soundEnabled: false, junk: 1 }),
    ).toEqual({ theme: 'dark', ageGroup: null, soundEnabled: false })
  })

  it('SS-04 filters by name and leaves old values untouched', () => {
    expect(pickKnownSettings({ breakMinutes: 7, theme: 'old' })).toEqual({
      breakMinutes: 7,
      theme: 'old',
    })
  })

  it('SS-04 ignores inherited and prototype keys', () => {
    expect(pickKnownSettings(Object.create({ theme: 'dark' }))).toEqual({})
    expect(pickKnownSettings({ toString: 'x', constructor: 'y' })).toEqual({})
  })
})
