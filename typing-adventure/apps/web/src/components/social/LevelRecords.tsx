import { t } from '@typing-adventure/i18n'
import type { Lang } from '@typing-adventure/game-engine'
import { levelLabel } from '@/lib/level-label'

interface LevelRecordsProps {
  lang: Lang
  bestWpm: Record<string, number>
}

const LEVELS = ['easy', 'medium', 'hard'] as const

export function LevelRecords({ lang, bestWpm }: LevelRecordsProps) {
  return (
    <section className="ui-card profile-section">
      <h2 className="ui-section-title">{t(lang, 'profileRecordByLevel')}</h2>
      <div className="profile-stats">
        {LEVELS.map((lvl) => (
          <div key={lvl} className="ui-card ui-card--inset profile-stat">
            <span className="profile-stat-value lb-wpm">{bestWpm[lvl] ?? 0}</span>
            <span className="profile-stat-label profile-label-cap">
              {`${levelLabel(lang, lvl)} WPM`}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}
