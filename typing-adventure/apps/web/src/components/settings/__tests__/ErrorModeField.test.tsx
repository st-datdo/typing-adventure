import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ErrorModeFieldView } from '../ErrorModeField'

const radios = (html: string) => html.match(/<button[^>]*role="radio"[\s\S]*?<\/button>/g) ?? []

describe('ErrorModeField', () => {
  it('EM-07 vi shows five options with block checked', () => {
    const html = renderToStaticMarkup(
      <ErrorModeFieldView lang="vi" value="block" onChange={() => {}} />,
    )
    expect(html).toContain('Khi gõ sai')
    const r = radios(html)
    expect(r).toHaveLength(5)
    expect(r[0]).toContain('Đứng chờ phím đúng')
    expect(r[1]).toContain('Xoá ngay lỗi 1')
    expect(r[2]).toContain('Xoá khi tới lỗi 2')
    expect(r[3]).toContain('Xoá khi tới lỗi 3')
    expect(r[4]).toContain('Bỏ qua lỗi')
    expect(r[0]).toContain('aria-checked="true"')
    expect(r.slice(1).every((x) => x.includes('aria-checked="false"'))).toBe(true)
  })

  it('EM-07 en labels and the current value is checked', () => {
    const html = renderToStaticMarkup(
      <ErrorModeFieldView lang="en" value="fix2" onChange={() => {}} />,
    )
    expect(html).toContain('When a key is wrong')
    const r = radios(html)
    expect(r).toHaveLength(5)
    expect(r[0]).toContain('Wait for the right key')
    expect(r[1]).toContain('Fix at 1st mistake')
    expect(r[2]).toContain('Fix at 2nd mistake')
    expect(r[3]).toContain('Fix at 3rd mistake')
    expect(r[4]).toContain('Skip mistakes')
    expect(r[2]).toContain('aria-checked="true"')
    expect(r[0]).toContain('aria-checked="false"')
  })
})
