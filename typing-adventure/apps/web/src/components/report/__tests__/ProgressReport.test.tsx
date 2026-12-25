import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { buildProgressReport } from '@typing-adventure/game-engine'
import type { Lang, ReportDayRow } from '@typing-adventure/game-engine'
import { en, t, tReplace, vi as viText, type TranslationKey } from '@typing-adventure/i18n'
import { HistoryPanel } from '@/components/history/HistoryPanel'
import { ChildManager } from '@/components/profiles/ChildManager'
import { ProgressReportView } from '../ProgressReport'

const settings = vi.hoisted(() => ({ lang: 'vi' }))

vi.mock('@/stores/settings-store', () => ({
  useSettingsStore: (select: (s: typeof settings) => unknown) => select(settings),
}))

vi.mock('@/stores/records-store', () => ({
  useRecordsStore: (select: (s: unknown) => unknown) =>
    select({
      records: { dayStreak: 0, totalGames: 0, totalWords: 0, lastPlayDate: '' },
      history: [],
    }),
}))

const LANGS: Lang[] = ['vi', 'en']
const BROKEN = /NaN|null|undefined|Infinity|\{\d\}/
const NOW: ReportDayRow = { date: '2026-12-25', games: 4, wpmTotal: 100, accuracyTotal: 360 }
const BEFORE: ReportDayRow = { date: '2026-12-18', games: 4, wpmTotal: 80, accuracyTotal: 372 }
const LABELS = ['reportGames', 'reportActiveDays', 'reportAvgWpm', 'reportAvgAccuracy'] as const

const render = (lang: Lang, rows: ReportDayRow[], name: string | null = 'Bé An') =>
  renderToStaticMarkup(
    <ProgressReportView
      lang={lang}
      student={{ id: 'kid', name, avatar: '🦊' }}
      report={buildProgressReport(rows, '2026-12-25', 7)}
      onPrint={() => {}}
    />,
  )

const field = (html: string, name: string) =>
  html
    .match(new RegExp(`<(\\w+)[^>]*data-field="${name}"[^>]*>([\\s\\S]*?)</\\1>`))?.[2]
    .replace(/<[^>]+>/g, '')

describe.each(LANGS)('progress report in %s', (lang) => {
  const other: Lang = lang === 'vi' ? 'en' : 'vi'

  it('AC-02 AC-07 shows the four numbers, their changes and the labels', () => {
    const html = render(lang, [NOW, BEFORE])
    expect(field(html, 'name')).toBe('Bé An')
    expect(field(html, 'games')).toBe('4')
    expect(field(html, 'activeDays')).toBe('1')
    expect(field(html, 'avgWpm')).toBe('25')
    expect(field(html, 'avgAccuracy')).toBe('90%')
    expect(field(html, 'games-delta')).toBe(t(lang, 'reportSame'))
    expect(field(html, 'avgWpm-delta')).toBe(tReplace(lang, 'reportUp', 5))
    expect(field(html, 'avgAccuracy-delta')).toBe(tReplace(lang, 'reportDown', 3))
    for (const key of LABELS) {
      expect(html).toContain(t(lang, key))
      expect(html).not.toContain(`>${t(other, key)}<`)
    }
    expect(html).toContain(t(lang, 'reportNote'))
    expect(html).toContain(t(lang, 'reportPrint'))
    expect(html).not.toMatch(BROKEN)
  })

  it.each([
    ['nothing', []],
    ['only the period before', [BEFORE]],
  ])('AC-03 with %s shows only the message', (_name, rows) => {
    const html = render(lang, rows)
    expect(html).toContain(tReplace(lang, 'reportEmpty', 7))
    expect(html).not.toContain('data-field')
    expect(html).not.toContain('<button')
    expect(html).not.toMatch(BROKEN)
  })

  it('AC-03 without a previous period shows a message instead of changes', () => {
    const html = render(lang, [NOW])
    expect(html).toContain(tReplace(lang, 'reportNoPrevious', 7))
    expect(field(html, 'games')).toBe('4')
    expect(html).not.toContain('-delta"')
    expect(html).not.toMatch(BROKEN)
  })

  it('AC-03 a student without a name gets the default name', () => {
    const html = render(lang, [NOW], null)
    expect(field(html, 'name')).toBe(t(lang, 'reportDefaultName'))
    expect(html).not.toMatch(BROKEN)
  })

  it('AC-07 history links to the own report', () => {
    settings.lang = lang
    const html = renderToStaticMarkup(<HistoryPanel onClose={() => {}} />)
    const link = html.match(/<a[^>]*href="\/report"[^>]*>(.*?)<\/a>/)
    expect(link?.[1]).toBe(t(lang, 'reportOpen'))
  })

  it('AC-07 the child manager links to the report of each child', () => {
    const html = renderToStaticMarkup(
      <ChildManager
        lang={lang}
        profiles={[
          { id: 'kid1', name: 'An', avatar: '🦊' },
          { id: 'kid2', name: 'Bin', avatar: '🐶' },
        ]}
        onChanged={() => {}}
      />,
    )
    expect(html).toContain(t(lang, 'reportChildren'))
    expect(html).toMatch(/<a[^>]*href="\/report\?student=kid1"[^>]*>🦊 An<\/a>/)
    expect(html).toMatch(/<a[^>]*href="\/report\?student=kid2"[^>]*>🐶 Bin<\/a>/)
  })
})

describe('report translations', () => {
  it('AC-07 every report key has its own text in both languages', () => {
    const keys = Object.keys(viText).filter((key) => key.startsWith('report')) as TranslationKey[]
    expect(keys.length).toBeGreaterThan(10)
    for (const key of keys) {
      expect(viText[key]).not.toBe(key)
      expect(en[key]).not.toBe(key)
      expect(en[key]).not.toBe(viText[key])
    }
  })
})
