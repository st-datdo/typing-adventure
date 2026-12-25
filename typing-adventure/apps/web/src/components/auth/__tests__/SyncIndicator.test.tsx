import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { t, type TranslationKey } from '@typing-adventure/i18n'
import type { Lang } from '@typing-adventure/game-engine'
import { SyncIndicator } from '../SyncIndicator'

const mocks = vi.hoisted(() => ({
  lang: 'vi',
  session: { user: { id: 'u1' } } as { user: { id: string } } | null,
}))

vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: mocks.session }),
}))

vi.mock('@/stores/settings-store', () => ({
  useSettingsStore: (select: (s: { lang: string }) => unknown) => select({ lang: mocks.lang }),
}))

const EXPECTED = {
  saved: { key: 'syncSaved', vi: 'Đã lưu ☁️', en: 'Saved ☁️' },
  syncing: { key: 'syncSyncing', vi: 'Đang đồng bộ...', en: 'Syncing...' },
  offline: { key: 'syncOffline', vi: 'Mất mạng 📴', en: 'Offline 📴' },
} as const

const STATUSES = ['saved', 'syncing', 'offline'] as const
const LANGS: Lang[] = ['vi', 'en']

beforeEach(() => {
  mocks.lang = 'vi'
  mocks.session = { user: { id: 'u1' } }
})

describe('SyncIndicator', () => {
  it.each(LANGS.flatMap((lang) => STATUSES.map((status) => ({ lang, status }))))(
    'AC-04 shows the $status label in $lang',
    ({ lang, status }) => {
      mocks.lang = lang
      const label = EXPECTED[status][lang]
      expect(t(lang, EXPECTED[status].key as TranslationKey)).toBe(label)
      expect(renderToStaticMarkup(<SyncIndicator status={status} />)).toBe(
        `<div class="sync-indicator sync--${status}" role="status">${label}</div>`,
      )
    },
  )

  it('AC-04 renders nothing when idle', () => {
    expect(renderToStaticMarkup(<SyncIndicator status="idle" />)).toBe('')
  })

  it.each(STATUSES)('AC-04 renders nothing for %s when signed out', (status) => {
    mocks.session = null
    expect(renderToStaticMarkup(<SyncIndicator status={status} />)).toBe('')
  })
})
