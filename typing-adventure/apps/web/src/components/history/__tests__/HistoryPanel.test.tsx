import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tReplace } from '@typing-adventure/i18n'
import { HistoryPanel } from '../HistoryPanel'

const state = vi.hoisted(() => ({
  records: { dayStreak: 5, totalGames: 12, totalWords: 120, lastPlayDate: '' },
  history: [],
}))

vi.mock('@/stores/records-store', () => ({
  useRecordsStore: (select: (s: typeof state) => unknown) => select(state),
}))

vi.mock('@/stores/settings-store', () => ({
  useSettingsStore: (select: (s: { lang: string }) => unknown) => select({ lang: 'vi' }),
}))

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-23T23:00:00.000Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

function streakText(lastPlayDate: string) {
  state.records.lastPlayDate = lastPlayDate
  const html = renderToStaticMarkup(<HistoryPanel onClose={() => {}} />)
  return html.match(/<div class="history-streak">.*?<\/span> (.*?)<br\/>/)?.[1]
}

describe('HistoryPanel day streak', () => {
  it.each([
    ['today', '2026-12-24', 5],
    ['yesterday', '2026-12-23', 5],
    ['two days ago', '2026-12-22', 0],
  ])('AC-06 last played %s', (_name, lastPlayDate, shown) => {
    expect(streakText(lastPlayDate)).toBe(tReplace('vi', 'streakDays', shown))
  })
})
