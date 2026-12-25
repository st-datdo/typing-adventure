import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LevelRecords } from '../LevelRecords'

const cells = (html: string) =>
  [
    ...html.matchAll(
      /<span class="profile-stat-value lb-wpm">(.*?)<\/span><span class="profile-stat-label profile-label-cap">(.*?)<\/span>/g,
    ),
  ].map((m) => [m[1], m[2]])

describe('LevelRecords', () => {
  it.each([
    {
      lang: 'vi' as const,
      title: 'Kỷ lục theo cấp độ',
      labels: ['🐣 Dễ WPM', '🐥 Vừa WPM', '🦅 Khó WPM'],
    },
    {
      lang: 'en' as const,
      title: 'Records by Level',
      labels: ['🐣 Easy WPM', '🐥 Medium WPM', '🦅 Hard WPM'],
    },
  ])('AC-03 shows level labels in $lang', ({ lang, title, labels }) => {
    const html = renderToStaticMarkup(
      <LevelRecords lang={lang} bestWpm={{ easy: 41, medium: 32 }} />,
    )
    expect(html).toContain(`<h2 class="ui-section-title">${title}</h2>`)
    expect(cells(html)).toEqual([
      ['41', labels[0]],
      ['32', labels[1]],
      ['0', labels[2]],
    ])
  })
})
