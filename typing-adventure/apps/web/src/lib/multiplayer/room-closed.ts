import type { RoomStatus } from './types'

interface ClosableState {
  connected: boolean
  roomId: string | null
  status: RoomStatus
  error: string | null
}

export function applyRoomClosed<S extends ClosableState>(
  state: S,
  roomId: string,
  initial: S,
  message: string,
): S {
  if (state.roomId !== roomId || state.status === 'FINISHED') return state
  return { ...initial, connected: state.connected, error: message }
}
