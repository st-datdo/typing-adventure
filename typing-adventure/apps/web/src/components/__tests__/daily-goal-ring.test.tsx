import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { vi as viDict, en as enDict } from '@typing-adventure/i18n'
import { DailyGoalRing } from '../game/DailyGoalRing'

const MIN = 60_000

function render(activeMs: number, goalMinutes = 10, streak = 0, lang: 'vi' | 'en' = 'vi') {
  return renderToStaticMarkup(
    <DailyGoalRing activeMs={activeMs} goalMinutes={goalMinutes} streak={streak} lang={lang} />,
  )
}

function attr(html: string, name: string): string | null {
  const m = html.match(new RegExp(`${name}="([^"]*)"`))
  return m ? m[1] : null
}

describe('DailyGoalRing', () => {
  it('DG-07 renders a progressbar from 0 to 100', () => {
    const html = render(0)
    expect(html).toContain('role="progressbar"')
    expect(attr(html, 'aria-valuemin')).toBe('0')
    expect(attr(html, 'aria-valuemax')).toBe('100')
    expect(attr(html, 'aria-valuenow')).toBe('0')
    expect(attr(html, 'data-done')).not.toBe('true')
  })

  it('DG-07 aria-valuenow is the floored percentage and the label shows x/y minutes', () => {
    const html = render(4.5 * MIN, 10)
    expect(attr(html, 'aria-valuenow')).toBe('45')
    expect(html).toContain('4/10')
    expect(attr(html, 'data-done')).not.toBe('true')
  })

  it('DG-07 caps at 100 and marks done when the goal is reached', () => {
    const html = render(25 * MIN, 20)
    expect(attr(html, 'aria-valuenow')).toBe('100')
    expect(attr(html, 'data-done')).toBe('true')
    expect(html).toContain('25/20')
  })

  it('DG-07 exactly the goal counts as done', () => {
    const html = render(15 * MIN, 15)
    expect(attr(html, 'aria-valuenow')).toBe('100')
    expect(attr(html, 'data-done')).toBe('true')
  })

  it('DG-07 shows the goal streak when it is above 0', () => {
    expect(render(0, 10, 4)).toContain('4')
    expect(render(0, 10, 4)).toContain('🔥')
    expect(render(0, 10, 0)).not.toContain('🔥')
  })

  it('DG-07 has an accessible name in the chosen language', () => {
    const label = attr(render(0, 10, 0, 'en'), 'aria-label')
    expect(label).toBeTruthy()
    expect(label).not.toBe(attr(render(0, 10, 0, 'vi'), 'aria-label'))
  })
})

describe('daily goal i18n', () => {
  it.each(['achGoal3', 'achGoal3Desc', 'achGoal7', 'achGoal7Desc'])(
    'DG-05 %s exists in vi and en',
    (key) => {
      const vi = viDict as Record<string, string>
      const en = enDict as Record<string, string>
      expect(vi[key]).toBeTruthy()
      expect(en[key]).toBeTruthy()
      expect(en[key]).not.toBe(vi[key])
    },
  )
})
