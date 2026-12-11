'use client'

import { useEffect, useState } from 'react'
import { ghostIndex, type GameState } from '@typing-adventure/game-engine'

interface GhostMarkerViewProps {
  wpm: number | null
  percent: number
  ahead: boolean
}

export function GhostMarkerView({ wpm, percent, ahead }: GhostMarkerViewProps) {
  if (wpm === null) return null
  return (
    <span
      className="ghost-marker"
      data-ahead={ahead ? 'true' : 'false'}
      aria-hidden="true"
      style={{ left: `${percent}%` }}
    >
      🐰
    </span>
  )
}

interface GhostMarkerProps {
  wpm: number | null
  gameState: GameState
}

export function GhostMarker({ wpm, gameState }: GhostMarkerProps) {
  const { startTime, isFinished, text, currentIndex } = gameState
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (wpm === null || startTime === null) {
      setIndex(0)
      return
    }
    const tick = () => setIndex(ghostIndex(wpm, (Date.now() - startTime) / 1000, text.length))
    tick()
    if (isFinished) return
    const id = setInterval(tick, 100)
    return () => clearInterval(id)
  }, [wpm, startTime, isFinished, text.length])

  const percent = text.length > 0 ? (index / text.length) * 100 : 0
  return <GhostMarkerView wpm={wpm} percent={percent} ahead={currentIndex > index} />
}
