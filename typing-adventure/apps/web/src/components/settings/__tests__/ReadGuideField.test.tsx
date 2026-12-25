import { beforeEach, describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { useSettingsStore } from '@/stores/settings-store'
import type { VoiceStatus } from '@/lib/audio/speech-engine'
import { AccessibilityFields } from '../AccessibilityFields'
import { ReadGuideFieldView } from '../ReadGuideField'

const render = (lang: 'vi' | 'en', checked: boolean, voiceStatus: VoiceStatus = 'ready') =>
  renderToStaticMarkup(
    <ReadGuideFieldView
      lang={lang}
      checked={checked}
      voiceStatus={voiceStatus}
      onChange={() => {}}
    />,
  )

const CHECKBOX = /<input[^>]*type="checkbox"[^>]*>/
const notice = (html: string) => html.match(/role="status"[^>]*>([^<]*)</)?.[1]

beforeEach(() => {
  useSettingsStore.setState(useSettingsStore.getInitialState(), true)
})

describe('ReadGuideField', () => {
  it.each([
    ['vi', 'Đọc hướng dẫn gõ'],
    ['en', 'Read typing hints aloud'],
  ] as const)('AC-01 %s has a named switch that follows its prop', (lang, label) => {
    const off = render(lang, false)
    const input = off.match(CHECKBOX)![0]
    const id = input.match(/aria-labelledby="([^"]+)"/)![1]
    expect(off.match(new RegExp(`id="${id}"[^>]*>([^<]*)<`))![1]).toBe(label)
    expect(input).not.toContain('checked')
    expect(render(lang, true).match(CHECKBOX)![0]).toContain('checked')
  })

  it('AC-01 sits in the Accessibility group and starts off', () => {
    const html = renderToStaticMarkup(<AccessibilityFields />)
    expect(html).toMatch(/^<div[^>]*role="group"/)
    const id = html.match(/id="([^"]+)"[^>]*>Đọc hướng dẫn gõ</)![1]
    const input = html.match(new RegExp(`<input[^>]*aria-labelledby="${id}"[^>]*>`))![0]
    expect(input).not.toContain('checked')
  })

  it.each([
    ['vi', 'missing', 'Máy này chưa có giọng đọc tiếng Việt nên chưa đọc được hướng dẫn.'],
    ['vi', 'unsupported', 'Trình duyệt này không đọc thành tiếng được.'],
    ['en', 'missing', 'This device has no English voice, so hints cannot be read aloud yet.'],
    ['en', 'unsupported', 'This browser cannot read aloud.'],
  ] as const)('AC-05 %s explains %s', (lang, status, text) => {
    for (const checked of [true, false]) expect(notice(render(lang, checked, status))).toBe(text)
  })

  it('AC-05 shows no notice when the voice is ready', () => {
    expect(notice(render('vi', true))).toBeUndefined()
  })
})
