import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RaceHistory, type RaceHistoryResult } from '../RaceHistory'

const result = (position: number, wpm: number): RaceHistoryResult => ({
  wpm,
  accuracy: 90 + position,
  position,
  createdAt: '2026-12-20T05:00:00.000Z',
  room: { level: 'easy', _count: { results: 4 } },
})

const results = [result(1, 61), result(2, 52), result(4, 33)]

const headers = (html: string) => [...html.matchAll(/<th>(.*?)<\/th>/g)].map((m) => m[1])

describe('RaceHistory', () => {
  it.each([
    {
      lang: 'vi' as const,
      title: 'Lịch sử đua',
      record: '1 thắng / 2 thua',
      heads: ['Thứ hạng', 'WPM', 'Chính xác', 'Cấp độ', 'Ngày'],
      level: '🐣 Dễ',
      locale: 'vi-VN',
    },
    {
      lang: 'en' as const,
      title: 'Race History',
      record: '1 W / 2 L',
      heads: ['Rank', 'WPM', 'Accuracy', 'Level', 'Date'],
      level: '🐣 Easy',
      locale: 'en-US',
    },
  ])(
    'AC-01 AC-02 AC-03 shows labels and rows in $lang',
    ({ lang, title, record, heads, level, locale }) => {
      const html = renderToStaticMarkup(<RaceHistory lang={lang} results={results} />)
      expect(html).toContain(`<h2 class="ui-section-title">${title}<span>${record}</span></h2>`)
      expect(headers(html)).toEqual(heads)

      const rows = html.split('<tbody>')[1].split('</tr>').slice(0, 3)
      const date = new Date(results[0].createdAt).toLocaleDateString(locale)
      const medals = ['🥇', '🥈', '#4']
      medals.forEach((medal, i) => {
        expect(rows[i]).toContain(`<td>${medal}<span class="social-table-of">/4</span></td>`)
        expect(rows[i]).toContain(`<td class="lb-wpm">${results[i].wpm}</td>`)
        expect(rows[i]).toContain(`<td>${results[i].accuracy}%</td>`)
        expect(rows[i]).toContain(`<td class="profile-label-cap">${level}</td>`)
        expect(rows[i]).toContain(date)
      })
    },
  )

  it('AC-01 drops the old unaccented and English labels in vi', () => {
    const html = renderToStaticMarkup(<RaceHistory lang="vi" results={results} />)
    const labels = html.split('<tbody>')[0]
    for (const old of ['Lich su dua', 'Thu hang', 'Ngay', 'Acc', 'Level']) {
      expect(labels).not.toContain(old)
    }
  })

  it.each(['vi', 'en'] as const)('AC-03 shows an unknown level as is in %s', (lang) => {
    const odd = { ...results[0], room: { level: 'expert', _count: { results: 4 } } }
    const html = renderToStaticMarkup(<RaceHistory lang={lang} results={[odd]} />)
    expect(html).toContain('<td class="profile-label-cap">expert</td>')
  })

  it('AC-05 renders nothing without results', () => {
    expect(renderToStaticMarkup(<RaceHistory lang="vi" results={[]} />)).toBe('')
  })

  it('AC-05 LevelRecords never compares lang', () => {
    const path = fileURLToPath(new URL('../LevelRecords.tsx', import.meta.url))
    expect(readFileSync(path, 'utf8')).not.toContain('lang === ')
  })

  it.each(['../RaceHistory.tsx', '../../../app/(social)/profile/[id]/page.tsx'])(
    'AC-05 %s compares lang only to pick a date locale',
    (path) => {
      const source = readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8')
      const all = source.match(/lang === /g) ?? []
      const dates = source.match(/toLocaleDateString\(\s*lang === 'vi' \? 'vi-VN' : 'en-US'/g) ?? []
      expect(all.length).toBeGreaterThan(0)
      expect(dates).toHaveLength(all.length)
    },
  )
})
