'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { REPORT_PERIODS } from '@typing-adventure/game-engine'
import type { Lang, ReportDelta, ReportPeriod } from '@typing-adventure/game-engine'
import { t, tReplace, type TranslationKey } from '@typing-adventure/i18n'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { TopBar } from '@/components/ui/TopBar'
import { getProgressReport, type ProgressReportData } from '@/lib/api/reports'
import { startRequest } from '@/lib/latest-request'
import { useSettingsStore } from '@/stores/settings-store'

const STATS: { field: keyof ReportDelta; label: TranslationKey; unit: string }[] = [
  { field: 'games', label: 'reportGames', unit: '' },
  { field: 'activeDays', label: 'reportActiveDays', unit: '' },
  { field: 'avgWpm', label: 'reportAvgWpm', unit: '' },
  { field: 'avgAccuracy', label: 'reportAvgAccuracy', unit: '%' },
]

function formatDay(lang: Lang, dayKey: string): string {
  return new Date(`${dayKey}T00:00:00Z`).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    timeZone: 'UTC',
  })
}

function deltaText(lang: Lang, value: number): string {
  if (value === 0) return t(lang, 'reportSame')
  return tReplace(lang, value > 0 ? 'reportUp' : 'reportDown', Math.abs(value))
}

interface ProgressReportViewProps extends ProgressReportData {
  lang: Lang
  onPrint: () => void
}

export function ProgressReportView({ lang, student, report, onPrint }: ProgressReportViewProps) {
  const { days, from, to, current, delta } = report

  if (current.games === 0) {
    return <div className="ui-card ui-empty">{tReplace(lang, 'reportEmpty', days)}</div>
  }

  return (
    <>
      <article className="progress-report">
        <header className="progress-report__head">
          <span className="progress-report__avatar" aria-hidden>
            {student.avatar}
          </span>
          <div>
            <h2 className="progress-report__title">{t(lang, 'reportTitle')}</h2>
            <p className="progress-report__name" data-field="name">
              {student.name?.trim() || t(lang, 'reportDefaultName')}
            </p>
            <p className="progress-report__dates">
              {tReplace(lang, 'reportDates', formatDay(lang, from), formatDay(lang, to))}
            </p>
          </div>
        </header>
        <dl className="progress-report__stats">
          {STATS.map(({ field, label, unit }) => (
            <div key={field} className="progress-report__stat">
              <dt>{t(lang, label)}</dt>
              <dd className="progress-report__value" data-field={field}>
                {current[field]}
                {unit}
              </dd>
              {delta && (
                <dd className="progress-report__delta" data-field={`${field}-delta`}>
                  {deltaText(lang, delta[field])}
                </dd>
              )}
            </div>
          ))}
        </dl>
        <p className="progress-report__compare">
          {tReplace(lang, delta ? 'reportCompare' : 'reportNoPrevious', days)}
        </p>
        <p className="progress-report__note">{t(lang, 'reportNote')}</p>
      </article>
      <button type="button" className="ui-btn ui-btn--primary report-print" onClick={onPrint}>
        {t(lang, 'reportPrint')}
      </button>
    </>
  )
}

type Response = Awaited<ReturnType<typeof getProgressReport>>

export function ProgressReport({ studentId }: { studentId?: string }) {
  const lang = useSettingsStore((s) => s.lang)
  const { data: session, status } = useSession()
  const userId = session?.user?.id
  const [days, setDays] = useState<ReportPeriod>(REPORT_PERIODS[0])
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState<{ key: string; res: Response } | null>(null)
  const requestKey = `${userId}:${days}:${attempt}`

  useEffect(() => {
    if (!userId) return
    return startRequest(
      (signal) => getProgressReport(days, studentId, signal),
      (res) => setLoaded({ key: requestKey, res }),
    )
  }, [userId, days, studentId, requestKey])

  if (status === 'loading') return <LoadingScreen lang={lang} />

  const res = loaded?.key === requestKey ? loaded.res : null

  const renderBody = () => {
    if (!userId || res?.error === 'Unauthorized') {
      return (
        <div className="ui-card ui-empty">
          <p>{t(lang, 'reportLogin')}</p>
          <Link href="/login" className="ui-btn ui-btn--primary">
            {t(lang, 'guestLogin')}
          </Link>
        </div>
      )
    }
    if (!res) return <LoadingScreen inline lang={lang} />
    if (res.success && res.data) {
      return <ProgressReportView lang={lang} {...res.data} onPrint={() => window.print()} />
    }
    if (res.error === 'Student not found') {
      return (
        <div className="ui-card ui-empty" role="alert">
          {t(lang, 'reportNotFound')}
        </div>
      )
    }
    return (
      <div className="ui-card ui-empty" role="alert">
        <p>{t(lang, 'reportError')}</p>
        <button type="button" className="ui-btn" onClick={() => setAttempt((n) => n + 1)}>
          {t(lang, 'reportRetry')}
        </button>
      </div>
    )
  }

  return (
    <div className="ui-page report-page">
      <TopBar
        back={{ href: '/', label: t(lang, 'backHome').replace('← ', '') }}
        title={t(lang, 'reportTitle')}
        subtitle={res?.data?.student.name}
      />
      {userId && (
        <div className="report-periods" role="group" aria-label={t(lang, 'reportPeriod')}>
          {REPORT_PERIODS.map((period) => (
            <button
              key={period}
              type="button"
              className={period === days ? 'ui-btn ui-btn--primary' : 'ui-btn'}
              aria-pressed={period === days}
              onClick={() => setDays(period)}
            >
              {tReplace(lang, 'reportDays', period)}
            </button>
          ))}
        </div>
      )}
      {renderBody()}
    </div>
  )
}
