'use client'

import { useEffect, useState } from 'react'
import type { GameState } from '@typing-adventure/game-engine'
import {
  AGE_PROFILES,
  calculateLiveStats,
  currentDayStreak,
  formatTime,
  getClockSeconds,
  getDailyKey,
} from '@typing-adventure/game-engine'
import { useSettingsStore } from '@/stores/settings-store'
import { useRecordsStore } from '@/stores/records-store'
import { t } from '@typing-adventure/i18n'
import { Icon } from '@/components/ui/icons/Icon'
import type { IconName } from '@/components/ui/icons/icons'

interface StatsBarProps {
  gameState: GameState
}

export function StatsBar({ gameState }: StatsBarProps) {
  const lang = useSettingsStore((s) => s.lang)
  const ageGroup = useSettingsStore((s) => s.ageGroup)
  const showSpeed = ageGroup === null || AGE_PROFILES[ageGroup].showSpeedStats
  const records = useRecordsStore((s) => s.records)
  const [liveStats, setLiveStats] = useState({ time: '0:00', cps: '0.00', wpm: 0, accuracy: 100 })

  useEffect(() => {
    const interval = setInterval(() => {
      if (!gameState.startTime || gameState.isFinished) return

      const elapsed = (Date.now() - gameState.startTime) / 1000
      const { cps, wpm, accuracy } = calculateLiveStats(gameState, elapsed)
      const time = formatTime(getClockSeconds(gameState, elapsed))

      setLiveStats({ time, cps: cps.toFixed(2), wpm, accuracy })
    }, 100)

    return () => clearInterval(interval)
  }, [
    gameState.startTime,
    gameState.isFinished,
    gameState.correctKeystrokes,
    gameState.totalKeystrokes,
    gameState.gameMode,
    gameState.timeAttackDuration,
  ])

  const bestWpm = records.bestWpm[gameState.level] ?? 0
  const dayStreak = currentDayStreak(
    records.dayStreak,
    records.lastPlayDate,
    getDailyKey(new Date()),
  )

  const allStats = [
    {
      cls: 'stat-time',
      icon: 'stopwatch' as IconName,
      label: t(lang, 'lblTime'),
      value: liveStats.time,
      tip: t(lang, 'tipTime'),
    },
    {
      cls: 'stat-cps',
      icon: 'bolt' as IconName,
      label: 'CPS',
      value: liveStats.cps,
      tip: t(lang, 'tipCps'),
    },
    {
      cls: 'stat-wpm',
      icon: 'rocket' as IconName,
      label: 'WPM',
      value: liveStats.wpm,
      tip: t(lang, 'tipWpm'),
    },
    {
      cls: 'stat-accuracy',
      icon: 'target' as IconName,
      label: t(lang, 'lblAccuracy'),
      value: `${liveStats.accuracy}%`,
      tip: t(lang, 'tipAccuracy'),
    },
    {
      cls: 'stat-score',
      icon: 'coin' as IconName,
      label: t(lang, 'lblScore'),
      value: gameState.score.toLocaleString(),
      tip: t(lang, 'tipScore'),
    },
    {
      cls: 'stat-best',
      icon: 'crown' as IconName,
      label: t(lang, 'lblBest'),
      value: bestWpm,
      tip: t(lang, 'tipBest'),
    },
    {
      cls: 'stat-streak',
      icon: 'flame' as IconName,
      label: 'Streak',
      value: `${dayStreak} ${t(lang, 'dayUnit')}`,
      tip: t(lang, 'tipStreak'),
    },
  ]
  const speedOnly = ['stat-cps', 'stat-wpm', 'stat-best']
  const stats = showSpeed ? allStats : allStats.filter((s) => !speedOnly.includes(s.cls))

  return (
    <section className={`stats-bar ${showSpeed ? 'stats-bar--strip' : 'stats-bar--cards'}`}>
      {stats.map((s) => (
        <div key={s.cls} className={`stat-card ${s.cls}`} title={s.tip}>
          <div className="stat-icon">
            <Icon name={s.icon} size={22} />
          </div>
          <div className="stat-info">
            <span className="stat-label">{s.label}</span>
            <span className="stat-value">{s.value}</span>
          </div>
        </div>
      ))}
    </section>
  )
}
