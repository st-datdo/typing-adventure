import { describe, expect, it } from 'vitest'
import * as RaceRoom from '../race-room'

type DisconnectInfo = { roomId: string; allDisconnected?: boolean } | null

let seq = 0
function uid(label: string): string {
  seq += 1
  return `rr_${label}_${seq}`
}

function roomWith(count: number) {
  const ids = Array.from({ length: count }, (_, i) => uid(`p${i}`))
  const [hostId, ...guestIds] = ids
  const room = RaceRoom.createRoom(hostId!, 'Host', '🧒', 'easy', 'cat dog')
  for (const id of guestIds) {
    const joined = RaceRoom.joinRoom(room.code, id, id, '🧒')
    expect(joined.error).toBeUndefined()
  }
  return { roomId: room.roomId, code: room.code, ids }
}

function racingRoom(count: number) {
  const ctx = roomWith(count)
  expect(RaceRoom.startCountdown(ctx.roomId)).toBe(true)
  expect(RaceRoom.startRace(ctx.roomId)).not.toBeNull()
  return ctx
}

describe('race-room', () => {
  it('RR-01 endRace keeps finished false for a player who did not finish and ranks them after finishers', () => {
    const { roomId, ids } = racingRoom(2)
    const [winner, loser] = ids as [string, string]
    expect(RaceRoom.playerFinish(roomId, winner, 30, 95, 20)).not.toBeNull()

    const results = RaceRoom.endRace(roomId)

    expect(RaceRoom.getRoom(roomId)?.players.get(loser)?.finished).toBe(false)
    expect(RaceRoom.getRoom(roomId)?.players.get(winner)?.finished).toBe(true)
    expect(results).toEqual([
      { userId: winner, wpm: 30, accuracy: 95, position: 1, finishTime: 20 },
      { userId: loser, wpm: 0, accuracy: 100, position: 2, finishTime: null },
    ])
  })

  it('RR-02 markDisconnected on the last connected player reports allDisconnected and keeps the room', () => {
    const { roomId, ids } = roomWith(2)
    const [first, last] = ids as [string, string]
    RaceRoom.markDisconnected(first)

    const info = RaceRoom.markDisconnected(last) as DisconnectInfo

    expect(info).not.toBeNull()
    expect(info?.roomId).toBe(roomId)
    expect(info?.allDisconnected).toBe(true)
    expect(RaceRoom.getRoom(roomId)).not.toBeNull()
  })

  it('RR-03 markDisconnected with others still connected reports allDisconnected false and flags only that player', () => {
    const { roomId, ids } = roomWith(2)
    const [host, guest] = ids as [string, string]

    const info = RaceRoom.markDisconnected(guest) as DisconnectInfo

    expect(info?.roomId).toBe(roomId)
    expect(info?.allDisconnected).toBe(false)
    const room = RaceRoom.getRoom(roomId)
    expect(room?.players.get(guest)?.disconnected).toBe(true)
    expect(room?.players.get(host)?.disconnected).toBe(false)
  })

  it('RR-04 joinRoom by a disconnected member of a full WAITING room rejoins without error', () => {
    const { roomId, code, ids } = roomWith(4)
    const member = ids[2]!
    RaceRoom.markDisconnected(member)

    const result = RaceRoom.joinRoom(code, member, member, '🧒')

    expect(result.error).toBeUndefined()
    expect(result.room?.roomId).toBe(roomId)
    expect(result.room?.players.get(member)?.disconnected).toBe(false)
    expect(result.room?.players.size).toBe(4)
  })
})
