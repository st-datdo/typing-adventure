import { createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { createRaceState, typeRaceKey } from '@/lib/multiplayer/race-session'
import { RaceTypingArea } from '../RaceTypingArea'

vi.mock('@/stores/settings-store', () => ({
  useSettingsStore: (select: (s: Record<string, unknown>) => unknown) =>
    select({ lang: 'en', keyboardCase: 'lower', fingerGuide: true }),
}))

const render = (typed = '') => {
  let gameState = createRaceState('cat dog', 'easy', 0)
  for (const char of typed) gameState = typeRaceKey(gameState, char, 1000)?.state ?? gameState
  return renderToStaticMarkup(
    <RaceTypingArea
      gameState={gameState}
      lastKeyFlash={null}
      onKeyClick={() => {}}
      inputRef={createRef<HTMLInputElement>()}
    />,
  )
}

const highlighted = (html: string) =>
  [...html.matchAll(/class="([^"]*)" data-key="([^"]*)"/g)]
    .filter(([, className]) => className.split(' ').includes('key--highlight'))
    .map(([, , key]) => key)

describe('AC-05 RaceTypingArea', () => {
  it('renders the text, the hidden input and the keyboard in that order', () => {
    const html = render()
    const positions = ['word-display-section', 'hidden-input', 'keyboard-section'].map((name) =>
      html.indexOf(`class="${name}"`),
    )
    expect(positions[0]).toBeGreaterThan(-1)
    expect(positions[1]).toBeGreaterThan(positions[0])
    expect(positions[2]).toBeGreaterThan(positions[1])
  })

  it('keeps every attribute of the hidden input', () => {
    const input =
      render()
        .match(/<input[^>]*>/)?.[0]
        .toLowerCase() ?? ''
    for (const attribute of [
      'type="text"',
      'autocomplete="off"',
      'autocorrect="off"',
      'autocapitalize="off"',
      'spellcheck="false"',
      'autofocus=""',
    ]) {
      expect(input).toContain(attribute)
    }
  })

  it('highlights the next key as the child types', () => {
    expect(highlighted(render())).toEqual(['c'])
    const html = render('c')
    expect(highlighted(html)).toEqual(['a'])
    expect(html).toContain('<span class="char char--correct" data-i="0">c</span>')
    expect(html).toContain('<span class="char char--active" data-i="1">a</span>')
  })
})

describe('AC-01 RaceTypingArea', () => {
  it('is memoized with the default props comparison', () => {
    expect(RaceTypingArea).toMatchObject({ $$typeof: Symbol.for('react.memo'), compare: null })
  })
})
