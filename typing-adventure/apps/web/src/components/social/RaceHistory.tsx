import { t, tReplace } from '@typing-adventure/i18n'
import type { Lang } from '@typing-adventure/game-engine'
import { levelLabel } from '@/lib/level-label'

export interface RaceHistoryResult {
  wpm: number
  accuracy: number
  position: number
  createdAt: string
  room: {
    level: string
    _count: { results: number }
  }
}

interface RaceHistoryProps {
  lang: Lang
  results: RaceHistoryResult[]
}

const MEDALS = ['🥇', '🥈', '🥉']

export function RaceHistory({ lang, results }: RaceHistoryProps) {
  if (results.length === 0) return null

  const wins = results.filter((r) => r.position === 1).length
  const losses = results.length - wins

  return (
    <section className="ui-card profile-section">
      <h2 className="ui-section-title">
        {t(lang, 'profileRaceTitle')}
        <span>{tReplace(lang, 'profileRaceRecord', wins, losses)}</span>
      </h2>
      <table className="social-table">
        <thead>
          <tr>
            <th>{t(lang, 'profileRaceRank')}</th>
            <th>{t(lang, 'lbColWpm')}</th>
            <th>{t(lang, 'thAcc')}</th>
            <th>{t(lang, 'ttLevel')}</th>
            <th>{t(lang, 'thDate')}</th>
          </tr>
        </thead>
        <tbody>
          {results.map((r, i) => (
            <tr key={i}>
              <td>
                {MEDALS[r.position - 1] ?? `#${r.position}`}
                <span className="social-table-of">/{r.room._count.results}</span>
              </td>
              <td className="lb-wpm">{r.wpm}</td>
              <td>{r.accuracy}%</td>
              <td className="profile-label-cap">{levelLabel(lang, r.room.level)}</td>
              <td className="social-table-dim">
                {new Date(r.createdAt).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
