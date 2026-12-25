import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createInitialState } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'
import { StatsBar } from '../StatsBar'

const state = vi.hoisted(() => ({
  records: {
    dayStreak: 5,
    lastPlayDate: null as string | null,
    bestWpm: { easy: 0, medium: 0, hard: 0 },
  },
}))

vi.mock('@/stores/records-store', () => ({
  useRecordsStore: (select: (s: typeof state) => unknown) => select(state),
}))

vi.mock('@/stores/settings-store', () => ({
  useSettingsStore: (select: (s: { lang: string; ageGroup: null }) => unknown) =>
    select({ lang: 'vi', ageGroup: null }),
}))

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-23T23:00:00.000Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

function streakValue(lastPlayDate: string | null) {
  state.records.lastPlayDate = lastPlayDate
  const html = renderToStaticMarkup(
    <StatsBar gameState={createInitialState('challenge', 'easy', 5)} />,
  )
  return html.match(
    /<div class="stat-card stat-streak"[\s\S]*?<span class="stat-value">(.*?)<\/span>/,
  )?.[1]
}

describe('StatsBar day streak', () => {
  it.each([
    ['two days ago', '2026-12-22'],
    ['a week ago', '2026-12-17'],
    ['never', null],
  ])('AC-01 shows 0 when last played %s', (_name, lastPlayDate) => {
    expect(streakValue(lastPlayDate)).toBe(`0 ${t('vi', 'dayUnit')}`)
  })

  it.each([
    ['today', '2026-12-24'],
    ['yesterday', '2026-12-23'],
  ])('AC-02 keeps the streak when last played %s', (_name, lastPlayDate) => {
    expect(streakValue(lastPlayDate)).toBe(`5 ${t('vi', 'dayUnit')}`)
  })
})
