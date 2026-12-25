import { describe, expect, it } from 'vitest'
import { en, vi } from '@typing-adventure/i18n'

const dicts: Record<'vi' | 'en', Record<string, string>> = { vi, en }
const keysOf = (dict: Record<string, string>) =>
  Object.keys(dict)
    .filter((key) => /^dc[A-Z]/.test(key))
    .sort()

describe('daily challenge i18n', () => {
  it('DCU-07: vi and en have the same dc keys', () => {
    expect(keysOf(dicts.vi).length).toBeGreaterThan(0)
    expect(keysOf(dicts.en)).toEqual(keysOf(dicts.vi))
  })

  it.each(keysOf(dicts.vi))('DCU-07: %s is filled in and translated', (key) => {
    expect(dicts.vi[key].trim()).toBeTruthy()
    expect(dicts.en[key]?.trim()).toBeTruthy()
    expect(dicts.en[key]).not.toBe(dicts.vi[key])
  })
})
