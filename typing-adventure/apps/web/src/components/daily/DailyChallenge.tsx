'use client'

import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { AGE_PROFILES, type Lang } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'
import { Keyboard } from '@/components/game/Keyboard'
import { WordDisplay } from '@/components/game/WordDisplay'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { TopBar } from '@/components/ui/TopBar'
import {
  startDailyChallenge,
  submitDailyChallenge,
  type DailyResult,
  type DailyRunInput,
  type DailyTicketData,
} from '@/lib/api/daily-challenge'
import { withCallback } from '@/lib/callback-path'
import { dailyFailure } from '@/lib/daily-challenge-errors'
import { createDailyRun, pressDailyKey } from '@/lib/daily-run'
import { shouldCaptureSpace } from '@/lib/game-input'
import { useSettingsStore } from '@/stores/settings-store'
import { DailyLeaderboard } from './DailyLeaderboard'

type Phase =
  | { kind: 'idle'; notice?: 'dcStartError' | 'dcRejected' }
  | { kind: 'starting' }
  | { kind: 'playing'; issued: DailyTicketData }
  | { kind: 'submitting' }
  | { kind: 'unsent'; run: DailyRunInput }
  | { kind: 'done'; result: DailyResult }
  | { kind: 'played' }

interface DailyTypingProps {
  lang: Lang
  dayKey: string
  onFinish: (keys: DailyRunInput['keys']) => void
}

function DailyTyping({ lang, dayKey, onFinish }: DailyTypingProps) {
  const [run, setRun] = useState(() => createDailyRun(dayKey))
  const [flash, setFlash] = useState<ComponentProps<typeof Keyboard>['lastKeyFlash']>(null)
  const runRef = useRef(run)
  const onFinishRef = useRef(onFinish)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    onFinishRef.current = onFinish
  }, [onFinish])

  const press = useCallback((char: string) => {
    const before = runRef.current
    const next = pressDailyKey(before, char, performance.now())
    if (next === before) return
    runRef.current = next
    setRun(next)
    setFlash({
      key: char.toLowerCase(),
      correct: next.state.currentIndex > before.state.currentIndex,
      id: next.keys.length,
    })
    if (next.state.isFinished) onFinishRef.current(next.keys)
  }, [])

  useEffect(() => {
    const input = inputRef.current
    const onInput = (e: Event) => {
      const data = (e as InputEvent).data
      if (data && data.length === 1) press(data)
      if (input) input.value = ''
    }
    const onKeydown = (e: KeyboardEvent) => {
      const capture = shouldCaptureSpace({
        key: e.key,
        panelOpen: false,
        navOpen: false,
        isFinished: runRef.current.state.isFinished,
        targetInSideNav: false,
      })
      if (!capture) return
      e.preventDefault()
      press(' ')
    }
    input?.addEventListener('input', onInput)
    document.addEventListener('keydown', onKeydown)
    input?.focus()
    return () => {
      input?.removeEventListener('input', onInput)
      document.removeEventListener('keydown', onKeydown)
    }
  }, [press])

  return (
    <div className="daily-typing" onClick={() => inputRef.current?.focus()}>
      <WordDisplay gameState={run.state} />
      <input
        ref={inputRef}
        type="text"
        className="hidden-input"
        aria-label={t(lang, 'dcTextLabel')}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
      />
      <Keyboard gameState={run.state} onKeyClick={press} lastKeyFlash={flash} />
    </div>
  )
}

function DailyResultCard({ lang, result }: { lang: Lang; result: DailyResult }) {
  return (
    <section className="ui-card daily-card daily-result" role="status">
      <h2>{t(lang, 'dcDone')}</h2>
      <dl className="daily-stats">
        <div>
          <dt>{t(lang, 'dcScore')}</dt>
          <dd>{result.score.toLocaleString()}</dd>
        </div>
        <div>
          <dt>{t(lang, 'dcWpm')}</dt>
          <dd>{result.wpm}</dd>
        </div>
        <div>
          <dt>{t(lang, 'dcAccuracy')}</dt>
          <dd>{result.accuracy}%</dd>
        </div>
        <div>
          <dt>{t(lang, 'dcTime')}</dt>
          <dd>{result.timeSeconds}</dd>
        </div>
      </dl>
    </section>
  )
}

function DailyGame({ lang }: { lang: Lang }) {
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })

  const start = async () => {
    setPhase({ kind: 'starting' })
    const res = await startDailyChallenge()
    if (res.success && res.data) setPhase({ kind: 'playing', issued: res.data })
    else if (dailyFailure(res.error) === 'played') setPhase({ kind: 'played' })
    else setPhase({ kind: 'idle', notice: 'dcStartError' })
  }

  const submit = async (run: DailyRunInput) => {
    setPhase({ kind: 'submitting' })
    const res = await submitDailyChallenge(run)
    if (res.success && res.data) {
      setPhase({ kind: 'done', result: res.data })
      return
    }
    const failure = dailyFailure(res.error)
    if (failure === 'played') setPhase({ kind: 'played' })
    else if (failure === 'rejected') setPhase({ kind: 'idle', notice: 'dcRejected' })
    else setPhase({ kind: 'unsent', run })
  }

  if (phase.kind === 'playing') {
    const { dayKey, ticket } = phase.issued
    return <DailyTyping lang={lang} dayKey={dayKey} onFinish={(keys) => submit({ ticket, keys })} />
  }

  if (phase.kind === 'submitting') {
    return <LoadingScreen inline lang={lang} label={t(lang, 'dcSubmitting')} />
  }

  return (
    <>
      {phase.kind === 'done' && <DailyResultCard lang={lang} result={phase.result} />}
      {phase.kind === 'played' && (
        <section className="ui-card daily-card daily-played" role="status">
          <p>{t(lang, 'dcAlreadyPlayed')}</p>
        </section>
      )}
      {phase.kind === 'unsent' && (
        <section className="ui-card daily-card" role="alert">
          <p>{t(lang, 'dcSubmitError')}</p>
          <button
            type="button"
            className="ui-btn ui-btn--go ui-btn--lg"
            onClick={() => submit(phase.run)}
          >
            {t(lang, 'dcResubmit')}
          </button>
        </section>
      )}
      {(phase.kind === 'idle' || phase.kind === 'starting') && (
        <section className="ui-card daily-card">
          <p>{t(lang, 'dcIntro')}</p>
          {phase.kind === 'idle' && phase.notice && (
            <p className="social-note social-note--err" role="alert">
              {t(lang, phase.notice)}
            </p>
          )}
          <button
            type="button"
            className="ui-btn ui-btn--go ui-btn--lg"
            disabled={phase.kind === 'starting'}
            onClick={start}
          >
            {t(lang, 'dcStart')}
          </button>
        </section>
      )}
      <DailyLeaderboard lang={lang} />
    </>
  )
}

export function DailyChallenge() {
  const lang = useSettingsStore((s) => s.lang)
  const ageGroup = useSettingsStore((s) => s.ageGroup)
  const { data: session, status } = useSession()

  const renderBody = () => {
    if (ageGroup !== null && !AGE_PROFILES[ageGroup].social) {
      return (
        <section className="ui-card daily-card">
          <p>{t(lang, 'dcNotAllowed')}</p>
          <Link href="/" className="ui-btn ui-btn--primary">
            {t(lang, 'ttBackHome')}
          </Link>
        </section>
      )
    }
    if (status === 'loading') return <LoadingScreen inline lang={lang} />
    if (!session?.user) {
      return (
        <section className="ui-card daily-card">
          <p>{t(lang, 'dcLogin')}</p>
          <Link href={withCallback('/login', '/daily')} className="ui-btn ui-btn--primary">
            {t(lang, 'guestLogin')}
          </Link>
        </section>
      )
    }
    return <DailyGame lang={lang} />
  }

  return (
    <main className="ui-page social-page">
      <TopBar back={{ href: '/', label: t(lang, 'ttBackHome') }} title={t(lang, 'dcTitle')} />
      {renderBody()}
    </main>
  )
}
