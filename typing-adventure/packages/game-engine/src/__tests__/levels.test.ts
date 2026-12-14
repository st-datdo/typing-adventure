import { describe, expect, it } from 'vitest'
import { LEVELS, WORDS, isLevel } from '../index'

describe('levels', () => {
  it('MP-06 LEVELS lists easy, medium, hard and matches the WORDS keys', () => {
    expect([...LEVELS]).toEqual(['easy', 'medium', 'hard'])
    expect([...LEVELS].sort()).toEqual(Object.keys(WORDS).sort())
  })

  it('MP-06 isLevel accepts every LEVELS entry', () => {
    for (const level of LEVELS) {
      expect(isLevel(level)).toBe(true)
    }
  })

  it('MP-06 isLevel rejects unknown, empty and wrong-case values', () => {
    expect(isLevel('expert')).toBe(false)
    expect(isLevel('')).toBe(false)
    expect(isLevel('EASY')).toBe(false)
  })
})
