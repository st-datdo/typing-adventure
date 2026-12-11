import type { Lang } from '@typing-adventure/game-engine'
import { goalPercentOf } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'

interface DailyGoalRingProps {
  activeMs: number
  goalMinutes: number
  streak: number
  lang: Lang
  celebrate?: boolean
}

const RADIUS = 15
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export function DailyGoalRing({
  activeMs,
  goalMinutes,
  streak,
  lang,
  celebrate = false,
}: DailyGoalRingProps) {
  const percent = goalPercentOf(activeMs, goalMinutes)
  const done = percent >= 100
  const minutes = Math.floor(activeMs / 60_000)
  const unit = t(lang, 'goalMinUnit')
  const label = `${t(lang, 'goalRingLabel')}: ${minutes}/${goalMinutes} ${unit}`

  return (
    <span className="ui-chip ui-chip--text ta-goal" data-done={done ? 'true' : 'false'}>
      <span
        className="ta-goal-ring"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        data-celebrate={celebrate ? 'true' : undefined}
        title={label}
      >
        <svg viewBox="0 0 36 36" width={32} height={32} aria-hidden="true">
          <circle className="ta-goal-track" cx="18" cy="18" r={RADIUS} />
          <circle
            className="ta-goal-fill"
            cx="18"
            cy="18"
            r={RADIUS}
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - percent / 100)}
          />
        </svg>
        <span className="ta-goal-text">
          {minutes}/{goalMinutes}
        </span>
      </span>
      {streak > 0 && (
        <span className="ta-goal-streak" title={t(lang, 'goalStreakTitle')}>
          🔥{streak}
        </span>
      )}
      <span className="ta-goal-live" aria-live="polite">
        {celebrate ? t(lang, 'goalReached') : ''}
      </span>
    </span>
  )
}
