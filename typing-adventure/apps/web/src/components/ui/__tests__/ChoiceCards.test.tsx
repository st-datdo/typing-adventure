import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ChoiceCards } from '../ChoiceCards'

const html = renderToStaticMarkup(
  <ChoiceCards
    labelId="lbl-mode"
    value="lesson"
    onChange={() => {}}
    options={[
      { value: 'classic', label: 'Cổ điển', icon: 'keyCap' },
      { value: 'lesson', label: 'Bài học', icon: 'book' },
      { value: 'timeAttack', label: 'Đua tốc độ', icon: 'stopwatch' },
    ]}
  />,
)

describe('ChoiceCards', () => {
  it('KR-11 is a labelled radiogroup', () => {
    expect(html).toMatch(
      /role="radiogroup"[^>]*aria-labelledby="lbl-mode"|aria-labelledby="lbl-mode"[^>]*role="radiogroup"/,
    )
  })

  it('KR-11 KR-18 one checked radio owns the roving tabindex', () => {
    const radios = html.match(/<button[^>]*role="radio"[^>]*>/g) ?? []
    expect(radios).toHaveLength(3)
    const checked = radios.filter((r) => r.includes('aria-checked="true"'))
    expect(checked).toHaveLength(1)
    expect(checked[0]).toContain('tabindex="0"')
    for (const r of radios.filter((r) => !r.includes('aria-checked="true"'))) {
      expect(r).toContain('tabindex="-1"')
    }
  })

  it('KR-05 KR-08 each card has an icon and the selected one a tick', () => {
    const cards = html.match(/<button[^>]*role="radio"[\s\S]*?<\/button>/g) ?? []
    for (const c of cards) expect(c).toContain('<svg')
    const check = html.match(/class="choice-check"[^>]*>[\s\S]*?<\/span>/)
    expect(check).toBeTruthy()
    expect(check![0]).toContain('<svg')
    expect((html.match(/class="choice-check"/g) ?? []).length).toBe(1)
  })
})

describe('ChoiceCards columns and description', () => {
  it('FX-14 columns 3 and describedBy', () => {
    const out = renderToStaticMarkup(
      <ChoiceCards
        labelId="lbl-fx"
        describedBy="fx-hint"
        columns={3}
        value="some"
        onChange={() => {}}
        options={[
          { value: 'lots', label: 'Nhiều', icon: 'rainbow' },
          { value: 'some', label: 'Vừa', icon: 'sparkle' },
          { value: 'few', label: 'Ít', icon: 'star' },
        ]}
      />,
    )
    const group = out.match(/<div[^>]*role="radiogroup"[^>]*>/)![0]
    expect(group).toContain('choice-cards--3')
    expect(group).toContain('aria-describedby="fx-hint"')
    expect(html).not.toContain('aria-describedby')
  })
})

describe('ChoiceCards hints and groups', () => {
  const grouped = renderToStaticMarkup(
    <ChoiceCards
      labelId="lbl-lesson"
      columns={1}
      value={7}
      onChange={() => {}}
      options={[
        { value: 0, label: 'Home', icon: 'home', group: 'Lớp 3', hint: 'Hàng cơ sở' },
        { value: 1, label: 'Top', icon: 'arrowUp', group: 'Lớp 3', hint: 'Hàng trên' },
        { value: 7, label: 'Số', icon: 'book', group: 'Lớp 4', hint: 'Hàng phím số' },
      ]}
    />,
  )
  const radios = grouped.match(/<button[^>]*role="radio"[^>]*>/g) ?? []
  const textOf = (id: string) => grouped.match(new RegExp(`id="${id}"[^>]*>([^<]*)<`))?.[1]
  const attr = (tag: string, name: string) => tag.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? ''

  it('AC-05 names each radio by its label and describes it by its hint', () => {
    expect(radios.map((r) => textOf(attr(r, 'aria-labelledby')))).toEqual(['Home', 'Top', 'Số'])
    expect(radios.map((r) => textOf(attr(r, 'aria-describedby')))).toEqual([
      'Hàng cơ sở',
      'Hàng trên',
      'Hàng phím số',
    ])
  })

  it('AC-05 stays one radiogroup with one checked radio and one tab stop', () => {
    expect(grouped.match(/role="radiogroup"/g)).toHaveLength(1)
    expect(radios.filter((r) => r.includes('aria-checked="true"'))).toHaveLength(1)
    const stops = radios.filter((r) => r.includes('tabindex="0"'))
    expect(stops).toHaveLength(1)
    expect(textOf(attr(stops[0], 'aria-labelledby'))).toBe('Số')
  })

  it('AC-05 shows each group title once, before its first card', () => {
    const titles = [...grouped.matchAll(/class="choice-group"[^>]*>([^<]*)</g)].map((m) => m[1])
    expect(titles).toEqual(['Lớp 3', 'Lớp 4'])
    expect(grouped.indexOf('Lớp 4')).toBeGreaterThan(grouped.indexOf('Hàng trên'))
    expect(grouped.indexOf('Lớp 4')).toBeLessThan(grouped.indexOf('Hàng phím số'))
  })

  it('AC-05 without hint and group no extra markup is added', () => {
    expect(html).not.toMatch(/choice-group|choice-hint|choice-text/)
    for (const r of html.match(/<button[^>]*role="radio"[^>]*>/g) ?? []) {
      expect(r).not.toMatch(/aria-labelledby|aria-describedby/)
    }
    expect(html).toContain('<span class="choice-label">Cổ điển</span>')
  })
})
