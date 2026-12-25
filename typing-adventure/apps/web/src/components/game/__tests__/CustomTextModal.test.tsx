import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Lang } from '@typing-adventure/game-engine'
import { CustomTextModal } from '../CustomTextModal'

const settings = vi.hoisted(() => ({ lang: 'vi' as Lang }))

vi.mock('@/stores/settings-store', () => ({
  useSettingsStore: (selector?: (s: typeof settings) => unknown) =>
    selector ? selector(settings) : settings,
}))

const render = () => renderToStaticMarkup(<CustomTextModal onStart={() => {}} onClose={() => {}} />)

describe('CustomTextModal', () => {
  beforeEach(() => {
    settings.lang = 'vi'
  })

  it.each([
    {
      lang: 'vi',
      title: '✏️ Nhập văn bản tùy chỉnh',
      label: 'Nhập đoạn văn bản bạn muốn luyện gõ:',
      placeholder: 'Ví dụ: Con mèo ngồi trên mái nhà...',
      count: '0 từ / 0 ký tự',
      cancel: 'Hủy',
      start: 'Bắt đầu luyện',
    },
    {
      lang: 'en',
      title: '✏️ Custom Text',
      label: 'Type any text you want to practice:',
      placeholder: 'e.g. The quick brown fox jumps over the lazy dog...',
      count: '0 words / 0 chars',
      cancel: 'Cancel',
      start: 'Start Typing',
    },
  ] as const)('AC-06 keeps the paragraph wording in $lang', (c) => {
    settings.lang = c.lang
    const html = render()
    const text = html.replace(/<!-- -->/g, '')
    expect(text).toContain(`>${c.title}</h2>`)
    expect(text).toContain(`>${c.label}</label>`)
    expect(text).toContain(`placeholder="${c.placeholder}"`)
    expect(text).toContain(`<div class="ta-hint">${c.count}</div>`)
    expect(text).toContain(`>${c.cancel}</button>`)
    expect(text).toMatch(new RegExp(`<button[^>]*disabled=""[^>]*>${c.start}</button>`))
  })
})
