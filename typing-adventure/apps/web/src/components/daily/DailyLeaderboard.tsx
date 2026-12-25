'use client'

import { useEffect, useState } from 'react'
import type { Lang } from '@typing-adventure/game-engine'
import { t, type TranslationKey } from '@typing-adventure/i18n'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import {
  getDailyLeaderboard,
  type DailyLeaderboardEntry,
  type DailyPeriod,
  type DailyScope,
} from '@/lib/api/daily-challenge'
import { startRequest } from '@/lib/latest-request'

const PERIODS: { value: DailyPeriod; label: TranslationKey }[] = [
  { value: 'day', label: 'dcPeriodDay' },
  { value: 'week', label: 'dcPeriodWeek' },
]

const SCOPES: { value: DailyScope; label: TranslationKey }[] = [
  { value: 'global', label: 'lbTabGlobal' },
  { value: 'friends', label: 'lbTabFriends' },
]

const MEDALS: Record<number, { icon: string; className: string }> = {
  1: { icon: '🥇', className: ' lb-row--gold' },
  2: { icon: '🥈', className: ' lb-row--silver' },
  3: { icon: '🥉', className: ' lb-row--bronze' },
}

interface TabsProps<T extends string> {
  lang: Lang
  label: TranslationKey
  options: { value: T; label: TranslationKey }[]
  value: T
  onChange: (value: T) => void
}

function Tabs<T extends string>({ lang, label, options, value, onChange }: TabsProps<T>) {
  return (
    <div className="ui-tabs" role="tablist" aria-label={t(lang, label)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={option.value === value}
          className={`ui-tab ${option.value === value ? 'ui-tab--active' : ''}`}
          onClick={() => onChange(option.value)}
        >
          {t(lang, option.label)}
        </button>
      ))}
    </div>
  )
}

function DailyRow({ lang, entry }: { lang: Lang; entry: DailyLeaderboardEntry }) {
  const medal = MEDALS[entry.rank]
  return (
    <li className={`ui-card lb-row${medal?.className ?? ''}${entry.isMe ? ' lb-row--me' : ''}`}>
      <span className="lb-rank">{medal?.icon ?? entry.rank}</span>
      <span className="lb-user">
        <span className="lb-avatar">{entry.avatar}</span>
        <span className="lb-name">
          {entry.name}
          {entry.isMe && <span className="lb-you">{` ${t(lang, 'lbYou')}`}</span>}
        </span>
      </span>
      <span className="lb-wpm">{entry.wpm}</span>
      <span className="lb-accuracy">{entry.accuracy}%</span>
      <span className="lb-score">{entry.score.toLocaleString()}</span>
    </li>
  )
}

interface DailyBoardProps {
  lang: Lang
  entries: DailyLeaderboardEntry[]
  me: DailyLeaderboardEntry | null
}

export function DailyBoard({ lang, entries, me }: DailyBoardProps) {
  const rows = me && !entries.some((entry) => entry.isMe) ? [...entries, me] : entries

  if (rows.length === 0) {
    return <div className="ui-card ui-empty">{t(lang, 'dcBoardEmpty')}</div>
  }

  return (
    <>
      <div className="lb-head" aria-hidden>
        <span>{t(lang, 'lbColRank')}</span>
        <span>{t(lang, 'lbColPlayer')}</span>
        <span>{t(lang, 'lbColWpm')}</span>
        <span>{t(lang, 'lbColAccuracy')}</span>
        <span>{t(lang, 'lbColScore')}</span>
      </div>
      <ol className="lb-list">
        {rows.map((entry, i) => (
          <DailyRow key={i} lang={lang} entry={entry} />
        ))}
      </ol>
    </>
  )
}

type Response = Awaited<ReturnType<typeof getDailyLeaderboard>>

export function DailyLeaderboard({ lang }: { lang: Lang }) {
  const [period, setPeriod] = useState<DailyPeriod>('day')
  const [scope, setScope] = useState<DailyScope>('global')
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState<{ key: string; res: Response } | null>(null)
  const requestKey = `${period}:${scope}:${attempt}`

  useEffect(
    () =>
      startRequest(
        (signal) => getDailyLeaderboard({ period, scope }, { signal }),
        (res) => setLoaded({ key: requestKey, res }),
      ),
    [period, scope, requestKey],
  )

  const res = loaded?.key === requestKey ? loaded.res : null

  const renderBody = () => {
    if (!res) return <LoadingScreen inline lang={lang} />
    if (res.success && res.data) {
      return <DailyBoard lang={lang} entries={res.data.entries} me={res.data.me} />
    }
    return (
      <div className="ui-card ui-empty" role="alert">
        <p>{t(lang, 'dcBoardError')}</p>
        <button type="button" className="ui-btn" onClick={() => setAttempt((n) => n + 1)}>
          {t(lang, 'dcBoardRetry')}
        </button>
      </div>
    )
  }

  return (
    <section className="daily-board" aria-labelledby="daily-board-title">
      <h2 id="daily-board-title" className="ui-section-title">
        {t(lang, 'dcBoardTitle')}
      </h2>
      <div className="daily-board-tabs">
        <Tabs lang={lang} label="dcPeriod" options={PERIODS} value={period} onChange={setPeriod} />
        <Tabs lang={lang} label="dcScope" options={SCOPES} value={scope} onChange={setScope} />
      </div>
      {renderBody()}
    </section>
  )
}
