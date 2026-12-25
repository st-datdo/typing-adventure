import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AgeGroup, Lang } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'
import type { DailyLeaderboardEntry } from '@/lib/api/daily-challenge'
import { SideNav } from '@/components/layout/SideNav'
import { DailyChallenge } from '../DailyChallenge'
import { DailyBoard } from '../DailyLeaderboard'

const mocks = vi.hoisted(() => ({
  settings: {
    lang: 'vi' as 'vi' | 'en',
    level: 'easy',
    soundMode: 'default',
    ageGroup: null as string | null,
    lockGamesUntilGoal: false,
  },
  session: null as { user: { id: string } } | null,
}))

vi.mock('@/stores/settings-store', () => ({
  useSettingsStore: <T,>(selector?: (s: typeof mocks.settings) => T) =>
    selector ? selector(mocks.settings) : mocks.settings,
}))

vi.mock('next-auth/react', () => ({
  useSession: () => ({
    data: mocks.session,
    status: mocks.session ? 'authenticated' : 'unauthenticated',
  }),
}))

const noop = () => {}

const entry = (over: Partial<DailyLeaderboardEntry> = {}): DailyLeaderboardEntry => ({
  rank: 1,
  name: 'An',
  avatar: '🦊',
  score: 900,
  wpm: 40,
  accuracy: 98,
  days: 1,
  isMe: false,
  ...over,
})

const page = (ageGroup: AgeGroup | null, loggedIn: boolean, lang: Lang = 'vi') => {
  Object.assign(mocks.settings, { ageGroup, lang })
  mocks.session = loggedIn ? { user: { id: 'u1' } } : null
  return renderToStaticMarkup(<DailyChallenge />)
}

const sideNav = (ageGroup: AgeGroup | null) => {
  mocks.settings.ageGroup = ageGroup
  return renderToStaticMarkup(
    <SideNav
      open
      onClose={noop}
      gameMode="classic"
      lessonIndex={0}
      timeAttackDuration={60}
      selectedWordPackId={null}
      onModeChange={noop}
      onLevelChange={noop}
      onLessonChange={noop}
      onTimeAttackChange={noop}
      onWordPackChange={noop}
      onOpenSettings={noop}
      onOpenHistory={noop}
    />,
  )
}

const count = (html: string, text: string) => html.split(text).length - 1

beforeEach(() => {
  mocks.settings.lang = 'vi'
})

describe('daily views', () => {
  it('DCU-03: components/daily never calls fetch directly', () => {
    const dir = fileURLToPath(new URL('..', import.meta.url))
    const files = readdirSync(dir).filter((name) => name.endsWith('.tsx'))
    expect(files.length).toBeGreaterThan(0)
    for (const name of files) expect(readFileSync(`${dir}/${name}`, 'utf8')).not.toMatch(/fetch\(/)
  })

  it('DCU-07: SideNav links to /daily only for groups with social features', () => {
    expect(sideNav('big')).toContain('href="/daily"')
    expect(sideNav(null)).toContain('href="/daily"')
    expect(sideNav('kid')).not.toContain('href="/daily"')
    expect(sideNav('little')).not.toContain('href="/daily"')
  })

  it.each(['vi', 'en'] as const)(
    'DCU-07: each kind of visitor gets the right card (%s)',
    (lang) => {
      const kid = page('kid', true, lang)
      expect(kid).toContain(t(lang, 'dcNotAllowed'))
      expect(kid).not.toContain(t(lang, 'dcBoardTitle'))
      expect(kid).not.toContain(`>${t(lang, 'dcStart')}<`)

      const guest = page('big', false, lang)
      expect(guest).toContain(t(lang, 'dcLogin'))
      expect(guest).toContain('href="/login?callbackUrl=%2Fdaily"')
      expect(guest).not.toContain(t(lang, 'dcBoardTitle'))

      for (const ageGroup of ['big', null] as const) {
        const player = page(ageGroup, true, lang)
        expect(player).toContain(`>${t(lang, 'dcStart')}<`)
        expect(player).toContain(t(lang, 'dcBoardTitle'))
      }
    },
  )

  it('DCU-06: my row is marked once when I am in the list', () => {
    const me = entry({ rank: 2, name: 'Bin', isMe: true })
    const html = renderToStaticMarkup(<DailyBoard lang="vi" entries={[entry(), me]} me={me} />)
    expect(count(html, 'lb-row--me')).toBe(1)
    expect(count(html, 'Bin')).toBe(1)
  })

  it('DCU-06: my row is added below when my rank is outside the list', () => {
    const me = entry({ rank: 57, name: 'Bin', isMe: true })
    const html = renderToStaticMarkup(<DailyBoard lang="vi" entries={[entry()]} me={me} />)
    expect(count(html, 'lb-row--me')).toBe(1)
    expect(html.indexOf('Bin')).toBeGreaterThan(html.indexOf('An'))
    expect(html).toContain('57')
  })

  it('DCU-06: an empty board says so', () => {
    const html = renderToStaticMarkup(<DailyBoard lang="en" entries={[]} me={null} />)
    expect(html).toContain(t('en', 'dcBoardEmpty'))
    expect(html).not.toContain('lb-row')
  })
})
