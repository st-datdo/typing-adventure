import { describe, expect, it } from 'vitest'
import { t } from '@typing-adventure/i18n'
import { applyRoomClosed } from '../room-closed'
import type { RoomStatus } from '../types'

interface State {
  connected: boolean
  roomId: string | null
  status: RoomStatus
  text: string
  error: string | null
}

const INITIAL: State = {
  connected: false,
  roomId: null,
  status: 'WAITING',
  text: '',
  error: null,
}

function inRoom(status: RoomStatus): State {
  return { connected: true, roomId: 'room_1', status, text: 'cat dog', error: null }
}

describe('applyRoomClosed', () => {
  it.each<RoomStatus>(['WAITING', 'RACING'])(
    'AC-07 leaves the room, stays connected and shows the message when %s',
    (status) => {
      expect(applyRoomClosed(inRoom(status), 'room_1', INITIAL, 'closed')).toEqual({
        connected: true,
        roomId: null,
        status: 'WAITING',
        text: '',
        error: 'closed',
      })
    },
  )

  it('AC-07 keeps the disconnected flag as it is', () => {
    const state = { ...inRoom('WAITING'), connected: false }
    expect(applyRoomClosed(state, 'room_1', INITIAL, 'closed').connected).toBe(false)
  })

  it('AC-07 ignores another room', () => {
    const state = inRoom('WAITING')
    expect(applyRoomClosed(state, 'room_2', INITIAL, 'closed')).toBe(state)
  })

  it('AC-07 ignores the event while the results are on screen', () => {
    const state = inRoom('FINISHED')
    expect(applyRoomClosed(state, 'room_1', INITIAL, 'closed')).toBe(state)
  })

  it('AC-07 has a message in both languages', () => {
    const viText = t('vi', 'mpRoomClosedInactive')
    const enText = t('en', 'mpRoomClosedInactive')
    expect(viText).toBeTruthy()
    expect(enText).toBeTruthy()
    expect(viText).not.toBe(enText)
  })
})
