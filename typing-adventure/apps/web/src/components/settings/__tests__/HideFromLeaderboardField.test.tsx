import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { t } from '@typing-adventure/i18n'
import type { Lang } from '@typing-adventure/game-engine'
import { HideFromLeaderboardFieldView } from '../HideFromLeaderboardField'

const render = (lang: Lang, value: boolean, isLoggedIn: boolean) =>
  renderToStaticMarkup(
    <HideFromLeaderboardFieldView
      lang={lang}
      value={value}
      isLoggedIn={isLoggedIn}
      onChange={() => {}}
    />,
  )

const checkbox = (html: string) => {
  const inputs = html.match(/<input[^>]*type="checkbox"[^>]*>/g) ?? []
  expect(inputs).toHaveLength(1)
  return inputs[0]
}

describe('HideFromLeaderboardField', () => {
  it.each([
    ['vi', 'Ẩn khỏi bảng xếp hạng'],
    ['en', 'Hide from leaderboards'],
  ] as const)('AC-01 %s shows the label and the hint', (lang, label) => {
    const html = render(lang, false, true)
    expect(html).toContain(label)
    expect(html).toContain(t(lang, 'hideLeaderboardDesc'))
    expect(html).not.toContain(t(lang, 'hideLeaderboardLogin'))
  })

  it.each(['vi', 'en'] as const)('AC-01 %s checked follows the value', (lang) => {
    const on = render(lang, true, true)
    expect(checkbox(on)).toContain('checked=""')
    expect(checkbox(on)).not.toContain('disabled')
    expect(on).toContain(t(lang, 'toggleOn'))
    const off = render(lang, false, true)
    expect(checkbox(off)).not.toContain('checked=""')
    expect(checkbox(off)).not.toContain('disabled')
    expect(off).toContain(t(lang, 'toggleOff'))
  })

  it.each(['vi', 'en'] as const)('AC-02 %s guest sees a locked, unchecked switch', (lang) => {
    const html = render(lang, true, false)
    expect(checkbox(html)).toContain('disabled=""')
    expect(checkbox(html)).not.toContain('checked=""')
    expect(html).toContain(t(lang, 'toggleOff'))
    expect(html).toContain(t(lang, 'hideLeaderboardLogin'))
  })
})
