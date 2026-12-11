import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { GhostFieldView } from '../GhostField'

const radios = (html: string) => html.match(/<button[^>]*role="radio"[\s\S]*?<\/button>/g) ?? []

describe('GhostField', () => {
  it('GR-06 vi shows four options with off checked', () => {
    const html = renderToStaticMarkup(<GhostFieldView lang="vi" value="off" onChange={() => {}} />)
    const r = radios(html)
    expect(r).toHaveLength(4)
    expect(r[0]).toContain('Tắt')
    expect(r[1]).toContain('Kỷ lục')
    expect(r[2]).toContain('Trung bình')
    expect(r[3]).toContain('Lần trước')
    expect(r[0]).toContain('aria-checked="true"')
    expect(r.slice(1).every((x) => x.includes('aria-checked="false"'))).toBe(true)
  })

  it('GR-06 en labels and the current value is checked', () => {
    const html = renderToStaticMarkup(
      <GhostFieldView lang="en" value="average" onChange={() => {}} />,
    )
    const r = radios(html)
    expect(r).toHaveLength(4)
    expect(r[0]).toContain('Off')
    expect(r[1]).toContain('Best')
    expect(r[2]).toContain('Average')
    expect(r[3]).toContain('Last')
    expect(r[2]).toContain('aria-checked="true"')
    expect(r[0]).toContain('aria-checked="false"')
  })
})
