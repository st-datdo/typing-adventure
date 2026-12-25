'use client'

import type { ReactNode } from 'react'
import { t } from '@typing-adventure/i18n'
import { useSettingsStore } from '@/stores/settings-store'
import { Mascot } from '@/components/little/Mascot'
import { Stars } from './Stars'

interface GameEndProps {
  message: string
  stars: number
  newBest: boolean
  onAgain: () => void
  onBack: () => void
  children?: ReactNode
}

export function GameEnd({ message, stars, newBest, onAgain, onBack, children }: GameEndProps) {
  const lang = useSettingsStore((s) => s.lang)
  return (
    <div className="games-end">
      <Mascot mood="happy">
        {message}
        {newBest && (
          <>
            <br />
            🏆 {t(lang, 'gameNewBest')}
          </>
        )}
      </Mascot>
      <div className="games-end-stars">
        <Stars n={stars} />
      </div>
      {children}
      <div className="little-home-actions">
        <button type="button" className="little-btn little-btn--go" onClick={onAgain}>
          🔁 {t(lang, 'gameAgain')}
        </button>
        <button type="button" className="little-btn little-btn--soft" onClick={onBack}>
          🎮 {t(lang, 'gameMenu')}
        </button>
      </div>
    </div>
  )
}
