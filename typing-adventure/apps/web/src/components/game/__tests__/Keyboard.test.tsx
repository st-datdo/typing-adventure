import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createInitialState, LESSONS } from '@typing-adventure/game-engine'
import { Keyboard } from '../Keyboard'

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const classOf = (html: string, dataKey: string) =>
  html.match(new RegExp(`<[^>]*class="([^"]*)"[^>]*data-key="${escapeRe(dataKey)}"`))?.[1] ?? null

const isHighlighted = (html: string, dataKey: string) =>
  /\bkey--highlight\b/.test(classOf(html, dataKey) ?? '')

const render = (lessonIndex: number, text: string) => {
  const gameState = { ...createInitialState('lesson', 'easy', 5, lessonIndex), text }
  return renderToStaticMarkup(<Keyboard gameState={gameState} onKeyClick={() => {}} />)
}

const numpadIndex = () => LESSONS.findIndex((l) => l.id === 'numpad-digits')

describe('Keyboard', () => {
  it('NUM-06 a shifted symbol highlights its base key and the opposite Shift', () => {
    const html = render(0, '@a')
    expect(classOf(html, '2')).not.toBeNull()
    expect(isHighlighted(html, '2')).toBe(true)
    expect(isHighlighted(html, 'shiftright')).toBe(true)
    expect(isHighlighted(html, 'shiftleft')).toBe(false)
  })

  it('NUM-06 a plain letter highlights only its own key', () => {
    const html = render(0, 'fa')
    expect(isHighlighted(html, 'f')).toBe(true)
    expect(isHighlighted(html, 'shiftleft')).toBe(false)
    expect(isHighlighted(html, 'shiftright')).toBe(false)
  })

  it('NUM-06 letter lessons hide the numpad but offer an off toggle', () => {
    const html = render(0, 'fa')
    expect(html).not.toContain('data-key="numpad-')
    expect(html).toMatch(/<button[^>]*aria-pressed="false"/)
  })

  it('NUM-06 numpad lessons show the numpad and highlight the numpad key', () => {
    const index = numpadIndex()
    expect(index).toBeGreaterThan(4)
    const html = render(index, '4 0')
    for (const key of ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '+', '-', '*', '/', '.']) {
      expect(html, key).toContain(`data-key="numpad-${key}"`)
    }
    expect(isHighlighted(html, 'numpad-4')).toBe(true)
    expect(isHighlighted(html, '4')).toBe(false)
    expect(html).toMatch(/<button[^>]*aria-pressed="true"/)
  })
})
