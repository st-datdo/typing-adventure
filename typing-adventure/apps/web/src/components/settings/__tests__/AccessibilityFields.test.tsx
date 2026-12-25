import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { AccessibilityFieldsView } from '../AccessibilityFields'

const render = (lang: 'vi' | 'en', readableFont: boolean) =>
  renderToStaticMarkup(
    <AccessibilityFieldsView
      lang={lang}
      readableFont={readableFont}
      onReadableFontChange={() => {}}
      highContrast={false}
      onHighContrastChange={() => {}}
    />,
  )

const GROUP = /<[a-z0-9]+[^>]*role="group"[^>]*>/
const CHECKBOX = /<input[^>]*type="checkbox"[^>]*>/

function nameOf(html: string, tag: RegExp) {
  const id = html.match(tag)?.[0].match(/aria-labelledby="([^"]+)"/)?.[1]
  return id ? html.match(new RegExp(`id="${id}"[^>]*>([^<]*)<`))?.[1] : undefined
}

describe('AccessibilityFields', () => {
  it.each([
    ['vi', 'Trợ năng', 'Phông chữ dễ đọc'],
    ['en', 'Accessibility', 'Easy-to-read font'],
  ] as const)('RF-01 %s group and switch have accessible names', (lang, group, label) => {
    const html = render(lang, false)
    expect(nameOf(html, GROUP)).toBe(group)
    expect(nameOf(html, CHECKBOX)).toBe(label)
  })

  it('RF-01 the switch follows the readableFont prop', () => {
    const off = render('vi', false)
    expect(off.match(CHECKBOX)?.[0]).toBeTruthy()
    expect(off.match(CHECKBOX)?.[0]).not.toContain('checked')
    expect(off).toContain('Tắt')
    const on = render('vi', true)
    expect(on.match(CHECKBOX)?.[0]).toContain('checked')
    expect(on).toContain('Bật')
  })

  it('RF-01 SettingsPanel renders AccessibilityFields', () => {
    const panel = readFileSync(join(__dirname, '..', 'SettingsPanel.tsx'), 'utf8')
    expect(panel).toContain('<AccessibilityFields />')
  })
})
