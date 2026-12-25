import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { t } from '@typing-adventure/i18n'
import { useSettingsStore } from '@/stores/settings-store'
import { TypingTestClock } from '../TypingTestClock'

const source = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8')

describe('TypingTestClock', () => {
  it('AC-07 keeps the timer markup and the start prompt before the first key', () => {
    const lang = useSettingsStore.getInitialState().lang
    expect(renderToStaticMarkup(<TypingTestClock startTime={null} />)).toBe(
      `<div class="typing-test__timer" aria-live="polite">${t(lang, 'ttPressToStart')}</div>`,
    )
  })

  it('AC-02 TypingTest delegates the clock and holds no timer state', () => {
    const parent = source('TypingTest.tsx')
    expect(parent).toContain('<TypingTestClock')
    expect(parent).not.toContain('setInterval')
    expect(parent).not.toContain('setRemaining')
  })

  it('AC-04 time up finishes the run through the store', () => {
    expect(source('TypingTestClock.tsx')).toMatch(
      /onTimeUp: \(\) => useTypingTestStore\.getState\(\)\.finish\(Date\.now\(\)\)/,
    )
  })
})
