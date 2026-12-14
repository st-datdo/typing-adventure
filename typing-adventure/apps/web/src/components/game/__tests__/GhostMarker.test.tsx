import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { GhostMarkerView } from '../GhostMarker'

const marker = (html: string) => html.match(/<span[^>]*class="ghost-marker"[^>]*>/)?.[0] ?? ''

describe('GhostMarker', () => {
  it('GR-06 renders nothing without a ghost wpm', () => {
    expect(renderToStaticMarkup(<GhostMarkerView wpm={null} percent={40} ahead={false} />)).toBe('')
  })

  it('GR-06 renders the rabbit at the ghost position', () => {
    const html = renderToStaticMarkup(<GhostMarkerView wpm={30} percent={25} ahead={false} />)
    const m = marker(html)
    expect(m).not.toBe('')
    expect(m).toContain('aria-hidden="true"')
    expect(m).toMatch(/style="[^"]*left:25%/)
    expect(m).toContain('data-ahead="false"')
    expect(html).toContain('🐰')
  })

  it('GR-06 marks when the player is ahead of the ghost', () => {
    const html = renderToStaticMarkup(<GhostMarkerView wpm={30} percent={62.5} ahead />)
    const m = marker(html)
    expect(m).toContain('data-ahead="true"')
    expect(m).toMatch(/style="[^"]*left:62.5%/)
  })
})
