import type { RoomState } from './types'

export interface ActiveRoomSummary {
  id: string
  code: string
  status: RoomState['status']
  level: string
  maxPlayers: number
  playerCount: number
  createdAt: string
}

type ActiveRoomsSource = () => ActiveRoomSummary[]

const SOURCE_KEY = Symbol.for('typing-adventure.active-rooms')

const shared = globalThis as { [SOURCE_KEY]?: ActiveRoomsSource }

export function publishActiveRooms(source: ActiveRoomsSource): void {
  shared[SOURCE_KEY] = source
}

export function readActiveRooms(): ActiveRoomSummary[] {
  return shared[SOURCE_KEY]?.() ?? []
}
