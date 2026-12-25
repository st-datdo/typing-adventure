import { describe, expect, it } from 'vitest'
import { getDayKeyStart, getDayStart, getRecentDayKeys, getWeekStart } from '../index'

const iso = (date: Date) => date.toISOString()

describe('day range in Vietnam time', () => {
  it('AC-01: a day key starts at 17:00Z of the previous UTC day', () => {
    expect(iso(getDayKeyStart('2026-12-25'))).toBe('2026-12-24T17:00:00.000Z')
    expect(iso(getDayKeyStart('2027-01-01'))).toBe('2026-12-31T17:00:00.000Z')
  })

  it.each([
    ['2026-12-24T16:59:59.999Z', '2026-12-23T17:00:00.000Z'],
    ['2026-12-24T17:00:00.000Z', '2026-12-24T17:00:00.000Z'],
    ['2026-12-24T23:00:00.000Z', '2026-12-24T17:00:00.000Z'],
    ['2026-12-25T00:00:00.000Z', '2026-12-24T17:00:00.000Z'],
    ['2026-12-31T17:00:00.000Z', '2026-12-31T17:00:00.000Z'],
  ])('AC-01: the day containing %s starts at %s', (now, start) => {
    expect(iso(getDayStart(new Date(now)))).toBe(start)
  })

  it('AC-01: goes back whole days across the new year', () => {
    const now = new Date('2027-01-01T05:00:00.000Z')
    expect(iso(getDayStart(now, 0))).toBe('2026-12-31T17:00:00.000Z')
    expect(iso(getDayStart(now, 1))).toBe('2026-12-30T17:00:00.000Z')
    expect(iso(getDayStart(now, 30))).toBe('2026-12-01T17:00:00.000Z')
  })

  it.each([
    ['Sunday 23:59:59', '2026-12-27T16:59:59.000Z', '2026-12-20T17:00:00.000Z'],
    ['Monday 00:00', '2026-12-27T17:00:00.000Z', '2026-12-27T17:00:00.000Z'],
    ['Thursday', '2026-12-24T03:00:00.000Z', '2026-12-20T17:00:00.000Z'],
    ['Friday 2027-01-01', '2027-01-01T05:00:00.000Z', '2026-12-27T17:00:00.000Z'],
    ['Sunday 2027-01-03', '2027-01-03T16:59:59.999Z', '2026-12-27T17:00:00.000Z'],
  ])('AC-01: the week of %s starts on Monday 00:00', (_name, now, start) => {
    expect(iso(getWeekStart(new Date(now)))).toBe(start)
  })

  it('AC-01: recent day keys ascend and end today', () => {
    expect(getRecentDayKeys(new Date('2026-12-31T17:00:00.000Z'), 4)).toEqual([
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
    ])
    expect(getRecentDayKeys(new Date('2026-12-31T16:59:59.999Z'), 1)).toEqual(['2026-12-31'])
  })

  it('AC-01: the first recent day key matches the start of the range', () => {
    const now = new Date('2026-12-24T23:00:00.000Z')
    const keys = getRecentDayKeys(now, 90)
    expect(keys).toHaveLength(90)
    expect(getDayKeyStart(keys[0])).toEqual(getDayStart(now, 89))
  })

  it('does not change the date passed in', () => {
    const now = new Date('2026-12-24T23:00:00.000Z')
    getDayStart(now, 3)
    getWeekStart(now)
    getRecentDayKeys(now, 7)
    expect(iso(now)).toBe('2026-12-24T23:00:00.000Z')
  })
})
