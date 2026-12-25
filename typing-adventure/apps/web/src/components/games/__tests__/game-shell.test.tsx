import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { t } from '@typing-adventure/i18n'

vi.mock('@/stores/settings-store', () => ({
  useSettingsStore: (pick: (s: unknown) => unknown) => pick({ lang: 'vi' }),
}))

import { GameEnd } from '../GameEnd'
import { GameHeader } from '../GameHeader'

const AGAIN = t('vi', 'gameAgain')
const MENU = t('vi', 'gameMenu')
const NEW_BEST = t('vi', 'gameNewBest')
const noop = () => {}

type ButtonElement = ReactElement<{ children?: ReactNode; onClick?: () => void }>

function buttons(node: ReactNode): ButtonElement[] {
  if (Array.isArray(node)) return node.flatMap(buttons)
  if (!isValidElement<{ children?: ReactNode }>(node)) return []
  if (node.type === 'button') return [node as ButtonElement]
  return buttons(node.props.children)
}

describe('GameHeader', () => {
  it('AC-04 renders the back button, the title and the counter', () => {
    const html = renderToStaticMarkup(
      <GameHeader icon="🎈" title="Bóng bay" onBack={noop}>
        <span className="games-counter">3/20</span>
      </GameHeader>,
    )
    expect(html).toBe(
      `<header class="little-top"><button type="button" class="little-chip" aria-label="${MENU}">⬅️</button>` +
        '<h1 class="little-title">🎈 Bóng bay</h1><span class="games-counter">3/20</span></header>',
    )
  })

  it('AC-04 renders without a counter', () => {
    const html = renderToStaticMarkup(<GameHeader icon="☄️" title="Thiên thạch" onBack={noop} />)
    expect(html).not.toContain('games-counter')
    expect(html).toContain('☄️ Thiên thạch')
  })
})

describe('GameEnd', () => {
  const props = { message: 'Giỏi quá', stars: 2, newBest: false, onAgain: noop, onBack: noop }

  it('AC-04 renders the message, the stars and both buttons in order', () => {
    const html = renderToStaticMarkup(<GameEnd {...props} />)
    expect(html).toMatch(/^<div class="games-end">/)
    expect(html).toContain('Giỏi quá')
    expect(html).toContain('little-mascot--happy')
    expect(html).toMatch(/<div class="games-end-stars"><span[^>]*aria-label="Đạt 2\/3 sao"/)
    expect(html.match(/star--on/g)).toHaveLength(2)
    expect(html).toContain(
      '<div class="little-home-actions">' +
        `<button type="button" class="little-btn little-btn--go">🔁 ${AGAIN}</button>` +
        `<button type="button" class="little-btn little-btn--soft">🎮 ${MENU}</button></div>`,
    )
  })

  it('AC-04 shows the new best line only when newBest', () => {
    expect(renderToStaticMarkup(<GameEnd {...props} />)).not.toContain(NEW_BEST)
    expect(renderToStaticMarkup(<GameEnd {...props} newBest />)).toContain(
      `Giỏi quá<br/>🏆 ${NEW_BEST}`,
    )
  })

  it('AC-04 puts children between the stars and the buttons', () => {
    const html = renderToStaticMarkup(
      <GameEnd {...props}>
        <p className="extra">riêng</p>
      </GameEnd>,
    )
    expect(html).toContain('</div><p class="extra">riêng</p><div class="little-home-actions">')
    expect(html.indexOf('games-end-stars')).toBeLessThan(html.indexOf('class="extra"'))
  })

  it('AC-04 wires play again to the first button and the menu to the second', () => {
    const calls: string[] = []
    let tree: ReactNode
    function Probe() {
      tree = GameEnd({
        ...props,
        onAgain: () => calls.push('again'),
        onBack: () => calls.push('back'),
      })
      return null
    }
    renderToStaticMarkup(<Probe />)
    buttons(tree).forEach((b) => b.props.onClick?.())
    expect(calls).toEqual(['again', 'back'])
  })
})
