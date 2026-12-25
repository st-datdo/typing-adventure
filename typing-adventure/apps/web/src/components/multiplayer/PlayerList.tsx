'use client'

import { t } from '@typing-adventure/i18n'
import type { RoomPlayerDTO } from '@/lib/multiplayer/types'
import { useSettingsStore } from '@/stores/settings-store'

interface PlayerListProps {
  players: RoomPlayerDTO[]
  currentUserId?: string
}

export function PlayerList({ players, currentUserId }: PlayerListProps) {
  const lang = useSettingsStore((s) => s.lang)

  return (
    <div className="mp-player-list">
      {players.map((p) => (
        <div
          key={p.userId}
          className={`mp-player-card ${p.ready ? 'mp-player-ready' : ''} ${p.finished ? 'mp-player-finished' : ''} ${p.disconnected ? 'mp-player-dc' : ''} ${p.userId === currentUserId ? 'mp-player-me' : ''}`}
        >
          <span className="mp-player-avatar">{p.avatar}</span>
          <span className="mp-player-name">
            {p.name}
            {p.userId === currentUserId && ` ${t(lang, 'lbYou')}`}
            {p.isHost && <span className="mp-host-badge">👑</span>}
          </span>
          <span className="mp-player-wpm">{p.wpm} WPM</span>
          <span className="mp-player-status">
            {p.disconnected ? '⚠️' : p.finished ? '🏁' : p.ready ? '✅' : '⏳'}
          </span>
        </div>
      ))}
    </div>
  )
}
