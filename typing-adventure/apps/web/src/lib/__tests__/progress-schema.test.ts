import { describe, expect, it } from 'vitest'
import { childProgressSchema, putSchema } from '@/lib/progress-schema'

const base = {
  little: {
    progress: { s: { seen: 2, firstTry: 1 } },
    stickers: ['🐱'],
    daily: { date: '2026-12-11', sessions: 1, bonus: 0 },
    dailyLimit: 2,
    pet: { kind: null, days: 0, lastDay: '' },
  },
  games: { best: { balloon: 3 }, plays: { balloon: 4 } },
  updatedAt: 10,
}

describe('AM-06 progress PUT schema', () => {
  it('AM-06 accepts an old body without campaign', () => {
    const parsed = putSchema.safeParse({ data: base })
    expect(parsed.success).toBe(true)
  })

  it('AM-06 keeps a valid campaign map', () => {
    const parsed = putSchema.safeParse({
      data: { ...base, campaign: { 'beach-1': 3, 'beach-2': 0 } },
      replace: true,
    })
    expect(parsed.success).toBe(true)
    if (parsed.success) expect(parsed.data.data.campaign).toEqual({ 'beach-1': 3, 'beach-2': 0 })
  })

  it('AM-06 rejects stars above 3, fractional or negative stars', () => {
    expect(childProgressSchema.safeParse({ ...base, campaign: { 'beach-1': 4 } }).success).toBe(
      false,
    )
    expect(childProgressSchema.safeParse({ ...base, campaign: { 'beach-1': 1.5 } }).success).toBe(
      false,
    )
    expect(childProgressSchema.safeParse({ ...base, campaign: { 'beach-1': -1 } }).success).toBe(
      false,
    )
  })

  it('AM-06 rejects stage ids longer than 32 characters', () => {
    expect(
      childProgressSchema.safeParse({ ...base, campaign: { ['x'.repeat(33)]: 1 } }).success,
    ).toBe(false)
  })

  it('AM-06 still validates the existing fields', () => {
    expect(childProgressSchema.safeParse({ ...base, updatedAt: -1 }).success).toBe(false)
    expect(
      childProgressSchema.safeParse({
        ...base,
        little: { ...base.little, progress: { '1': { seen: 1, firstTry: 1 } } },
      }).success,
    ).toBe(false)
  })
})
