import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { en, t, tReplace, vi as viText, type TranslationKey } from '@typing-adventure/i18n'
import type { RoomPlayerDTO } from '@/lib/multiplayer/types'
import type { MultiplayerState } from '../MultiplayerProvider'
import LobbyPage from '@/app/(multiplayer)/lobby/page'
import RacePage from '@/app/(multiplayer)/race/[roomId]/page'

const mocks = vi.hoisted(() => ({
  lang: 'en',
  finished: false,
  auth: { data: null, status: 'unauthenticated' } as { data: unknown; status: string },
  state: {} as unknown,
}))

vi.mock('next-auth/react', () => ({ useSession: () => mocks.auth }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {} }) }))
vi.mock('@/hooks/useMultiplayer', () => ({
  useMultiplayer: () => ({ state: mocks.state, userId: 'me', leaveRoom: () => {} }),
}))
vi.mock('@/hooks/useSound', () => ({ useSound: () => ({}) }))
vi.mock('@/hooks/useSpeech', () => ({ useSpeech: () => ({}) }))
vi.mock('@/stores/settings-store', () => ({
  useSettingsStore: (select: (s: Record<string, unknown>) => unknown) =>
    select({ lang: mocks.lang, soundMode: 'default', keyboardCase: 'lower', fingerGuide: true }),
}))
vi.mock('@/lib/multiplayer/race-session', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/multiplayer/race-session')>()
  return {
    ...original,
    createRaceState: (...args: Parameters<typeof original.createRaceState>) => ({
      ...original.createRaceState(...args),
      isFinished: mocks.finished,
    }),
  }
})

const VIETNAMESE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/iu

const player = (
  userId: string,
  name: string,
  extra: Partial<RoomPlayerDTO> = {},
): RoomPlayerDTO => ({
  userId,
  name,
  avatar: '🐱',
  ready: false,
  currentIndex: 0,
  wpm: 0,
  accuracy: 100,
  finished: false,
  disconnected: false,
  isHost: false,
  ...extra,
})

const setState = (extra: Partial<MultiplayerState> = {}) => {
  mocks.state = {
    connected: true,
    roomId: 'r1',
    code: 'ABC123',
    text: 'cat dog',
    level: 'easy',
    status: 'WAITING',
    players: [player('me', 'Ann'), player('p2', 'Bob')],
    countdownSeconds: null,
    raceStartTime: null,
    results: null,
    error: null,
    ...extra,
  } satisfies MultiplayerState
}

const tr = (key: string) => t('en', key as TranslationKey)
const trReplace = (key: string, ...args: number[]) => tReplace('en', key as TranslationKey, ...args)

const renderEnglish = (page: 'lobby' | 'race') => {
  const html = renderToStaticMarkup(page === 'lobby' ? <LobbyPage /> : <RacePage />)
  expect(html.normalize('NFC')).not.toMatch(VIETNAMESE)
  return html
}

const expectLabels = (html: string, keys: string[]) => {
  for (const key of keys) expect(html, key).toContain(tr(key))
}

beforeEach(() => {
  mocks.lang = 'en'
  mocks.finished = false
  mocks.auth = { data: { user: { id: 'me' } }, status: 'authenticated' }
  setState()
})

describe('AC-01 lobby in English', () => {
  it('loading', () => {
    mocks.auth = { data: null, status: 'loading' }
    expectLabels(renderEnglish('lobby'), ['loadingText'])
  })

  it('signed out', () => {
    mocks.auth = { data: null, status: 'unauthenticated' }
    const html = renderEnglish('lobby')
    expectLabels(html, ['mpTitle', 'mpLoginPrompt', 'guestLogin'])
    expect(html).toContain(`aria-label="${tr('mpBack')}"`)
  })

  it('menu while connecting', () => {
    setState({ roomId: null, connected: false, players: [] })
    const html = renderEnglish('lobby')
    expectLabels(html, [
      'mpTitle',
      'mpSubtitle',
      'mpConnecting',
      'mpCreateRoom',
      'mpCreateRoomDesc',
      'mpJoinRoom',
      'mpJoinRoomDesc',
    ])
    expect(html).toContain(`aria-label="${tr('mpBackToGame')}"`)
  })

  it('in a room', () => {
    setState({
      players: [
        player('me', 'Ann', { isHost: true }),
        player('p2', 'Bob', { ready: true }),
        player('p3', 'Cat', { disconnected: true }),
      ],
    })
    const html = renderEnglish('lobby')
    expectLabels(html, [
      'mpRoomTitle',
      'mpRoomCode',
      'mpCopy',
      'mpPlayerWaiting',
      'mpPlayerReady',
      'mpDisconnected',
      'mpHintReady',
      'mpReadyButton',
      'mpLeaveRoom',
    ])
    expect(html).toContain(trReplace('mpPlayers', 3, 4))
    expect(html).toContain('Ann (you)')
    expect(html).not.toContain('Bob (you)')
    expect(html).toContain(`aria-label="${tr('mpLeaveRoom')}"`)
  })

  it('alone in a room', () => {
    setState({ players: [player('me', 'Ann')] })
    expectLabels(renderEnglish('lobby'), ['mpHintShare'])
  })
})

describe('AC-02 race in English', () => {
  it('COUNTDOWN', () => {
    setState({ status: 'COUNTDOWN', countdownSeconds: 3 })
    const html = renderEnglish('race')
    expectLabels(html, ['mpRoomTitle'])
    expect(html).toContain('Ann (you)')
    expect(html).not.toContain('Bob (you)')
  })

  it('RACING', () => {
    setState({ status: 'RACING' })
    expectLabels(renderEnglish('race'), ['mpRoomTitle'])
  })

  it('RACING with the finish card', () => {
    mocks.finished = true
    setState({
      status: 'RACING',
      players: [
        player('me', 'Ann', { finished: true }),
        player('p2', 'Bob'),
        player('p3', 'Cat', { disconnected: true }),
      ],
    })
    const html = renderEnglish('race')
    expectLabels(html, ['lblAccuracy', 'lblTime', 'mpDisconnected'])
    expect(html).toContain(trReplace('mpFinishWaiting', 1))
  })

  it.each([
    {
      key: 'mpFinishAllDone',
      players: [player('me', 'Ann'), player('p2', 'Bob', { finished: true })],
    },
    { key: 'mpFinishSummary', players: [player('me', 'Ann')] },
  ])('finish card shows $key', ({ key, players }) => {
    mocks.finished = true
    setState({ status: 'RACING', players })
    expectLabels(renderEnglish('race'), [key])
  })

  it('FINISHED', () => {
    setState({
      status: 'FINISHED',
      results: [
        { userId: 'me', wpm: 40, accuracy: 98, position: 1, finishTime: 12.34 },
        { userId: 'gone', wpm: 10, accuracy: 80, position: 2, finishTime: null },
      ],
    })
    const html = renderEnglish('race')
    expectLabels(html, ['mpResults', 'profilePlayer', 'mpNotFinished', 'mpBackToLobby', 'mpToGame'])
    expect(html).toContain('Ann (you)')
    expect(html).toContain('12.3s')
    expect(html).toContain(`aria-label="${tr('mpToGame')}"`)
  })

  it('connecting', () => {
    setState({ connected: false, roomId: null })
    expectLabels(renderEnglish('race'), ['mpConnecting'])
  })

  it('WAITING', () => {
    const html = renderEnglish('race')
    expectLabels(html, ['mpWaitingStart', 'mpRoomCode', 'mpReadyButton', 'mpLeaveRoom'])
    expect(html).toContain('Ann (you)')
  })
})

describe('Vietnamese', () => {
  it('lobby and race follow the selected language', () => {
    mocks.lang = 'vi'
    const lobby = renderToStaticMarkup(<LobbyPage />)
    expect(lobby).toContain('Phòng Đua')
    expect(lobby).toContain('Ann (bạn)')
    const race = renderToStaticMarkup(<RacePage />)
    expect(race).toContain('Chờ bắt đầu...')
    expect(race).toContain('Ann (bạn)')
  })
})

describe('AC-03 no hard-coded labels', () => {
  it.each([
    '../../../app/(multiplayer)/lobby/page.tsx',
    '../../../app/(multiplayer)/race/[roomId]/page.tsx',
    '../PlayerList.tsx',
    '../../auth/SyncIndicator.tsx',
    '../../social/RaceHistory.tsx',
    '../../../app/(social)/profile/[id]/page.tsx',
  ])('%s', (path) => {
    const source = readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8')
    expect(source.normalize('NFC')).not.toMatch(VIETNAMESE)
    expect(source).not.toMatch(
      />\s*(Accuracy|Time)\s*<|✅ Copied|📋 Copy|'(DC|DNF|Player)'|Multiplayer Race|Lich su|Thu hang|'Ngay'/,
    )
  })
})

describe('AC-07 translation keys', () => {
  const params = (text: string) => [...new Set(text.match(/\{\d+\}/g) ?? [])].sort()

  it('vi and en have the same keys', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(viText).sort())
  })

  it('new keys use the same parameters in both languages', () => {
    const keys = (Object.keys(viText) as TranslationKey[]).filter((key) =>
      /^(mp|sync|profileRace)[A-Z]/.test(key),
    )
    expect(keys.length).toBeGreaterThan(30)
    for (const key of keys) {
      expect(params(en[key]), key).toEqual(params(viText[key]))
      expect(en[key].normalize('NFC'), key).not.toMatch(VIETNAMESE)
    }
  })
})
