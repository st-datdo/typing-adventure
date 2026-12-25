import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { formatLastActive } from '../last-active'

const now = new Date('2026-12-20T05:00:00.000Z')
const daysAgo = (days: number) => new Date(now.getTime() - days * 86400000).toISOString()

describe('formatLastActive', () => {
  it.each([
    ['vi', 0, 'Hôm nay'],
    ['vi', 1, 'Hôm qua'],
    ['vi', 2, '2 ngày trước'],
    ['vi', 6, '6 ngày trước'],
    ['en', 0, 'Today'],
    ['en', 1, 'Yesterday'],
    ['en', 2, '2d ago'],
    ['en', 6, '6d ago'],
  ] as const)('AC-04 %s %i days ago', (lang, days, label) => {
    expect(formatLastActive(lang, daysAgo(days), now)).toBe(label)
  })

  it.each([
    ['vi', 'vi-VN'],
    ['en', 'en-US'],
  ] as const)('AC-04 %s shows a %s date from 7 days', (lang, locale) => {
    const date = new Date(daysAgo(7)).toLocaleDateString(locale, { month: 'short', day: 'numeric' })
    expect(formatLastActive(lang, daysAgo(7), now)).toBe(date)
  })

  it('AC-04 shows a dash without a date', () => {
    expect(formatLastActive('vi', null, now)).toBe('—')
    expect(formatLastActive('en', null, now)).toBe('—')
  })

  it.each([
    ['../last-active.ts', 1],
    ['../level-label.ts', 0],
    ['../../app/(social)/friends/page.tsx', 0],
  ])('AC-05 %s compares lang only to pick a date locale', (path, count) => {
    const source = readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8')
    const dates = source.match(/toLocaleDateString\(\s*lang === 'vi' \? 'vi-VN' : 'en-US'/g) ?? []
    expect(source.match(/lang === /g) ?? []).toHaveLength(count)
    expect(dates).toHaveLength(count)
  })
})
