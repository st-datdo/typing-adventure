import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createStateFromCustomText, type GameState } from '@typing-adventure/game-engine'
import { WordDisplay } from '../WordDisplay'

const make = (patch: Partial<GameState>): GameState => ({
  ...createStateFromCustomText('ab cd', 'easy'),
  ...patch,
})

const charAt = (html: string, i: number) =>
  html.match(new RegExp(`<span[^>]*class="char[^"]*"[^>]*data-i="${i}"[^>]*>`))?.[0] ?? ''

const hint = (html: string) => html.match(/<[^>]*class="[^"]*\berror-hint\b[^"]*"[^>]*>/)

describe('WordDisplay error mode', () => {
  it('EM-07 marks unfixed mistakes as wrong and the rest as correct', () => {
    const html = renderToStaticMarkup(
      <WordDisplay gameState={make({ errorMode: 'fix2', currentIndex: 2, wrongIndices: [0] })} />,
    )
    expect(charAt(html, 0)).toContain('char--wrong')
    expect(charAt(html, 0)).not.toContain('char--correct')
    expect(charAt(html, 1)).toContain('char--correct')
    expect(charAt(html, 1)).not.toContain('char--wrong')
    expect(charAt(html, 2)).toContain('char--active')
  })

  it('EM-07 shows the Backspace hint only when the cursor is blocked', () => {
    const blocked = renderToStaticMarkup(
      <WordDisplay gameState={make({ errorMode: 'fix1', currentIndex: 1, wrongIndices: [0] })} />,
    )
    expect(hint(blocked)).toBeTruthy()
    expect(blocked).toContain('Backspace')

    const open = renderToStaticMarkup(
      <WordDisplay gameState={make({ errorMode: 'fix2', currentIndex: 1, wrongIndices: [0] })} />,
    )
    expect(hint(open)).toBeNull()

    const plain = renderToStaticMarkup(<WordDisplay gameState={make({ currentIndex: 1 })} />)
    expect(hint(plain)).toBeNull()
    expect(plain).not.toContain('char--wrong')
  })
})
