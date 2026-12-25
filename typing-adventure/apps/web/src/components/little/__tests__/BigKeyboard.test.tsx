import type { ComponentProps } from 'react'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { BigKeyboard } from '../BigKeyboard'

function render(props: Partial<ComponentProps<typeof BigKeyboard>> = {}): string {
  return renderToStaticMarkup(
    <BigKeyboard
      target={null}
      hintLevel={0}
      wrongKey={null}
      pressedKey={null}
      onPress={() => {}}
      {...props}
    />,
  )
}

function keysWithClass(html: string, cls: string): string[] {
  return Array.from(html.matchAll(/<button[^>]*>/g), ([tag]) => tag)
    .filter((tag) => (tag.match(/class="([^"]*)"/)?.[1] ?? '').split(' ').includes(cls))
    .map((tag) => tag.match(/aria-label="([^"]*)"/)?.[1] ?? '')
}

describe('BigKeyboard', () => {
  it('AC-05 is a memo component with the default comparison', () => {
    const component = BigKeyboard as unknown as { $$typeof: symbol; compare: unknown }
    expect(component.$$typeof).toBe(Symbol.for('react.memo'))
    expect(component.compare).toBeNull()
  })

  it('AC-05 renders 26 plain letter keys', () => {
    const html = render()
    expect(keysWithClass(html, 'little-key').sort().join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ')
    expect(html).toContain('little-kb--hint0')
    expect(html).not.toMatch(/little-key--/)
    expect(html).not.toContain('👇')
  })

  it('AC-05 marks only the target, wrong and pressed keys', () => {
    const html = render({
      target: 'a',
      wrongKey: { key: 's', id: 1 },
      pressedKey: { key: 'd', id: 2 },
    })
    expect(keysWithClass(html, 'little-key--target')).toEqual(['A'])
    expect(keysWithClass(html, 'little-key--wrong')).toEqual(['S'])
    expect(keysWithClass(html, 'little-key--pressed')).toEqual(['D'])
  })

  it('AC-05 shows the pointing hand on the target only at hintLevel 2', () => {
    expect(render({ target: 'a', hintLevel: 1 })).not.toContain('👇')
    const html = render({ target: 'a', hintLevel: 2 })
    expect(html.match(/👇/g)).toHaveLength(1)
    expect(html).toMatch(/aria-label="A"[^>]*>A<span[^>]*>👇<\/span><\/button>/)
  })
})
