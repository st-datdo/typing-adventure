'use client'

import type { ReactNode } from 'react'
import { t } from '@typing-adventure/i18n'
import { useSettingsStore } from '@/stores/settings-store'

interface GameHeaderProps {
  icon: string
  title: string
  onBack: () => void
  children?: ReactNode
}

export function GameHeader({ icon, title, onBack, children }: GameHeaderProps) {
  const lang = useSettingsStore((s) => s.lang)
  return (
    <header className="little-top">
      <button
        type="button"
        className="little-chip"
        aria-label={t(lang, 'gameMenu')}
        onClick={onBack}
      >
        ⬅️
      </button>
      <h1 className="little-title">
        {icon} {title}
      </h1>
      {children}
    </header>
  )
}
