import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { RoomPlayerDTO } from '@/lib/multiplayer/types'
import { RaceTrack } from '../RaceTrack'

const player = (userId: string, extra: Partial<RoomPlayerDTO> = {}): RoomPlayerDTO => ({
  userId,
  name: userId,
  avatar: '🐱',
  ready: true,
  currentIndex: 0,
  wpm: 0,
  accuracy: 100,
  finished: false,
  disconnected: false,
  isHost: false,
  ...extra,
})

const renderLanes = (players: RoomPlayerDTO[], textLength = 40) =>
  renderToStaticMarkup(<RaceTrack players={players} textLength={textLength} currentUserId="me" />)
    .split('<div class="mp-track-lane')
    .slice(1)

describe('AC-04 RaceTrack', () => {
  it('shows position and WPM of every player', () => {
    const lanes = renderLanes([
      player('me', { currentIndex: 10, wpm: 21 }),
      player('rival', { currentIndex: 30, wpm: 34 }),
    ])

    expect(lanes).toHaveLength(2)
    expect(lanes[0]).toContain('mp-track-mine')
    expect(lanes[0]).toContain('width:25%')
    expect(lanes[0]).toContain('left:25%')
    expect(lanes[0]).toContain('21 WPM')
    expect(lanes[1]).not.toContain('mp-track-mine')
    expect(lanes[1]).toContain('width:75%')
    expect(lanes[1]).toContain('left:75%')
    expect(lanes[1]).toContain('34 WPM')
  })

  it('marks only finished and disconnected players', () => {
    const lanes = renderLanes([
      player('me'),
      player('done', { currentIndex: 40, finished: true }),
      player('gone', { disconnected: true }),
    ])

    expect(lanes.map((lane) => lane.includes('mp-track-finished'))).toEqual([false, true, false])
    expect(lanes.map((lane) => lane.includes('mp-track-dc'))).toEqual([false, false, true])
    expect(lanes[1]).toContain('width:100%')
  })

  it('keeps the position between 0% and 100%', () => {
    expect(renderLanes([player('me', { currentIndex: 50 })])[0]).toContain('width:100%')
    expect(renderLanes([player('me', { currentIndex: 5 })], 0)[0]).toContain('width:0%')
  })
})
