import type { Server, Socket } from 'socket.io'
import type { ClientToServerEvents, ServerToClientEvents } from './types'
import { playerToDTO } from './types'
import { publishActiveRooms } from './active-rooms'
import * as RaceRoom from './race-room'
import * as AntiCheat from './anti-cheat'
import { saveRaceResult } from './race-persistence'
import { isLevel, pickWords } from '@typing-adventure/game-engine'

type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>
type TypedServer = Server<ClientToServerEvents, ServerToClientEvents>

const ROOM_CLOSE_DELAY_MS = 30_000
const CLEANUP_INTERVAL_MS = 60_000

const socketToUser = new Map<string, string>()
const userToSocket = new Map<string, string>()

const disconnectTimers = new Map<string, ReturnType<typeof setTimeout>>()

export function setupSocketGateway(io: TypedServer): void {
  publishActiveRooms(RaceRoom.listActiveRooms)
  setInterval(() => {
    for (const roomId of RaceRoom.cleanupStaleRooms()) {
      io.to(roomId).emit('room_closed', { roomId, reason: 'inactive' })
    }
  }, CLEANUP_INTERVAL_MS)

  io.on('connection', (socket: TypedSocket) => {
    const userId = (socket.handshake.auth as { userId?: string }).userId
    const userName = (socket.handshake.auth as { name?: string }).name ?? 'Player'
    const userAvatar = (socket.handshake.auth as { avatar?: string }).avatar ?? '🧒'

    if (!userId) {
      socket.emit('error', { code: 'AUTH_REQUIRED', message: 'userId required' })
      socket.disconnect()
      return
    }

    const existingSocketId = userToSocket.get(userId)
    if (existingSocketId) {
      const oldSocket = io.sockets.sockets.get(existingSocketId)
      if (oldSocket) oldSocket.disconnect()
    }

    socketToUser.set(socket.id, userId)
    userToSocket.set(userId, socket.id)

    const timer = disconnectTimers.get(userId)
    if (timer) {
      clearTimeout(timer)
      disconnectTimers.delete(userId)
    }

    const reconnected = RaceRoom.reconnectPlayer(userId)
    if (reconnected) {
      const { room } = reconnected
      socket.join(room.roomId)
      io.to(room.roomId).emit('player_reconnected', { userId })
      socket.emit('room_joined', {
        roomId: room.roomId,
        code: room.code,
        text: room.text,
        level: room.level,
        status: room.status,
        players: [...room.players.values()].map((p) => playerToDTO(p, room.hostUserId)),
      })
    }

    socket.on('create_room', ({ level }) => {
      if (!isLevel(level)) {
        socket.emit('error', { code: 'INVALID_LEVEL', message: 'Invalid level' })
        return
      }

      const text = pickWords(level, 15)
      const room = RaceRoom.createRoom(userId, userName, userAvatar, level, text)

      socket.join(room.roomId)
      AntiCheat.initPlayerCheck(userId)

      socket.emit('room_created', {
        roomId: room.roomId,
        code: room.code,
        text: room.text,
        players: [...room.players.values()].map((p) => playerToDTO(p, room.hostUserId)),
      })
    })

    socket.on('join_room', ({ code }) => {
      const { room, error } = RaceRoom.joinRoom(code, userId, userName, userAvatar)

      if (!room) {
        socket.emit('error', { code: 'JOIN_FAILED', message: error ?? 'Failed to join' })
        return
      }

      socket.join(room.roomId)
      AntiCheat.initPlayerCheck(userId)

      const player = room.players.get(userId)
      if (player) {
        socket.to(room.roomId).emit('player_joined', playerToDTO(player, room.hostUserId))
      }

      socket.emit('room_joined', {
        roomId: room.roomId,
        code: room.code,
        text: room.text,
        level: room.level,
        status: room.status,
        players: [...room.players.values()].map((p) => playerToDTO(p, room.hostUserId)),
      })
    })

    socket.on('player_ready', ({ roomId }) => {
      const result = RaceRoom.setPlayerReady(roomId, userId)
      if (!result) return

      io.to(roomId).emit('ready_status', { readyPlayers: result.readyPlayers })

      if (result.allReady) {
        RaceRoom.runCountdown(roomId, {
          onTick: (seconds) => io.to(roomId).emit('countdown', { seconds }),
          onStart: (room) => {
            io.to(roomId).emit('race_start', {
              text: room.text,
              startTime: room.startedAt ?? Date.now(),
            })
            RaceRoom.startRaceDeadline(roomId, () => finishRace(io, roomId))
          },
        })
      }
    })

    socket.on('progress', ({ roomId, currentIndex, wpm, accuracy }) => {
      const room = RaceRoom.getRoom(roomId)
      if (!room) return

      const cheatResult = AntiCheat.recordProgress(userId, currentIndex, wpm, room.text.length)
      if (!cheatResult.valid) {
        if (cheatResult.shouldKick) {
          socket.emit('error', { code: 'CHEAT_DETECTED', message: 'Suspicious activity detected' })
          handleLeave(socket, io, userId, roomId)
          return
        }
        return
      }

      const player = RaceRoom.updateProgress(roomId, userId, currentIndex, wpm, accuracy)
      if (player) {
        io.to(roomId).emit('progress_update', {
          userId,
          currentIndex: player.currentIndex,
          wpm: player.wpm,
          accuracy: player.accuracy,
        })
      }
    })

    socket.on('finish', ({ roomId, wpm, accuracy, timeSeconds }) => {
      const result = RaceRoom.playerFinish(roomId, userId, wpm, accuracy, timeSeconds)
      if (!result) return

      io.to(roomId).emit('player_finished', {
        userId,
        wpm: result.player.wpm,
        accuracy: result.player.accuracy,
        rank: result.player.rank ?? 1,
        finishTime: result.player.finishTime ?? timeSeconds,
      })

      if (result.allFinished) {
        finishRace(io, roomId)
      } else {
        RaceRoom.startFinishDeadline(roomId, () => finishRace(io, roomId))
      }
    })

    socket.on('leave_room', ({ roomId }) => {
      handleLeave(socket, io, userId, roomId)
    })

    socket.on('disconnect', () => {
      socketToUser.delete(socket.id)

      const info = RaceRoom.markDisconnected(userId)
      if (!info) {
        userToSocket.delete(userId)
        return
      }

      if (info.allDisconnected) {
        RaceRoom.closeRoom(info.roomId)
        userToSocket.delete(userId)
        return
      }

      io.to(info.roomId).emit('player_disconnected', { userId })

      const timer = setTimeout(() => {
        disconnectTimers.delete(userId)
        handleLeave(socket, io, userId, info.roomId)
      }, 15_000)
      disconnectTimers.set(userId, timer)
    })
  })
}

function handleLeave(socket: TypedSocket, io: TypedServer, userId: string, roomId: string): void {
  const result = RaceRoom.leaveRoom(userId)
  AntiCheat.removePlayerCheck(userId)
  socket.leave(roomId)

  if (result && !result.isEmpty) {
    io.to(roomId).emit('player_left', { userId })
    if (result.newHostId) {
      io.to(roomId).emit('host_changed', { userId: result.newHostId })
    }

    const room = RaceRoom.getRoom(roomId)
    if (room && room.status === 'RACING') {
      const activePlayers = [...room.players.values()].filter((p) => !p.disconnected)
      if (activePlayers.length === 0 || activePlayers.every((p) => p.finished)) {
        finishRace(io, roomId)
      }
    }
  }
}

function finishRace(io: TypedServer, roomId: string): void {
  const room = RaceRoom.getRoom(roomId)
  if (!room) return
  const snapshot = {
    code: room.code,
    text: room.text,
    level: room.level,
    startedAt: room.startedAt,
  }

  const results = RaceRoom.endRace(roomId)
  if (!results) return

  io.to(roomId).emit('race_end', { results })

  saveRaceResult(snapshot, results).catch((error: unknown) => {
    console.error(`[multiplayer] failed to save race ${roomId}`, error)
  })

  RaceRoom.scheduleClose(roomId, ROOM_CLOSE_DELAY_MS)
}
