'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { t, tReplace } from '@typing-adventure/i18n'
import {
  TYPING_TEST_MIN_ACCURACY,
  TYPING_TEST_SECONDS,
  TYPING_TEST_TIERS,
} from '@typing-adventure/game-engine'
import type { Level } from '@typing-adventure/game-engine'
import { TopBar } from '@/components/ui/TopBar'
import { WordDisplay } from '@/components/game/WordDisplay'
import { shouldCaptureSpace } from '@/lib/game-input'
import { useSettingsStore } from '@/stores/settings-store'
import { useTypingTestStore } from '@/stores/typing-test-store'
import { LEVEL_LABEL, TIER_LABEL } from './Certificate'

const LEVELS: Level[] = ['easy', 'medium', 'hard']

export function TypingTest() {
  const lang = useSettingsStore((s) => s.lang)
  const gameState = useTypingTestStore((s) => s.gameState)
  const result = useTypingTestStore((s) => s.result)
  const bests = useTypingTestStore((s) => s.bests)
  const start = useTypingTestStore((s) => s.start)
  const [level, setLevel] = useState<Level>('easy')
  const [running, setRunning] = useState(false)
  const [remaining, setRemaining] = useState(TYPING_TEST_SECONDS)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!running || result) return
    const typeChar = (char: string) => {
      const store = useTypingTestStore.getState()
      if (store.result || store.gameState.isFinished) return
      if (store.gameState.startTime === null) store.setStartTime(Date.now())
      store.keypress(char.toLowerCase())
      if (useTypingTestStore.getState().gameState.isFinished) store.finish(Date.now())
    }
    const onInput = (e: Event) => {
      const data = (e as InputEvent).data
      if (data && data.length === 1) typeChar(data)
      if (inputRef.current) inputRef.current.value = ''
    }
    const onKeydown = (e: KeyboardEvent) => {
      const target = e.target instanceof Element ? e.target : null
      const capture = shouldCaptureSpace({
        key: e.key,
        panelOpen: false,
        navOpen: false,
        isFinished: useTypingTestStore.getState().gameState.isFinished,
        targetInSideNav: target?.closest('.side-nav') != null,
      })
      if (!capture) return
      e.preventDefault()
      typeChar(' ')
    }
    const input = inputRef.current
    input?.addEventListener('input', onInput)
    document.addEventListener('keydown', onKeydown)
    input?.focus()
    return () => {
      input?.removeEventListener('input', onInput)
      document.removeEventListener('keydown', onKeydown)
    }
  }, [running, result])

  useEffect(() => {
    if (!running || result || gameState.startTime === null) return
    const startTime = gameState.startTime
    const id = setInterval(() => {
      const left = Math.max(0, TYPING_TEST_SECONDS - (Date.now() - startTime) / 1000)
      setRemaining(left)
      if (left <= 0) useTypingTestStore.getState().finish(Date.now())
    }, 200)
    return () => clearInterval(id)
  }, [running, result, gameState.startTime])

  const begin = (lv: Level) => {
    setLevel(lv)
    start(lv)
    setRemaining(TYPING_TEST_SECONDS)
    setRunning(true)
  }

  const header = (
    <TopBar back={{ href: '/', label: t(lang, 'ttBackHome') }} title={t(lang, 'ttTitle')} />
  )

  if (!running) {
    return (
      <div className="typing-test">
        {header}
        <section className="ui-card typing-test__panel">
          <p>{tReplace(lang, 'ttIntro', TYPING_TEST_SECONDS)}</p>
          <h2>{t(lang, 'ttPickLevel')}</h2>
          <div className="typing-test__levels">
            {LEVELS.map((lv) => {
              const best = bests[lv]
              return (
                <button
                  key={lv}
                  type="button"
                  className={`ui-btn ${lv === level ? 'ui-btn--primary' : ''}`}
                  onClick={() => setLevel(lv)}
                >
                  {t(lang, LEVEL_LABEL[lv])}
                  {best && (
                    <span className="typing-test__best">
                      {t(lang, 'ttBest')}: {t(lang, TIER_LABEL[best.tier])}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          <button
            type="button"
            className="ui-btn ui-btn--go ui-btn--lg"
            onClick={() => begin(level)}
          >
            {t(lang, 'ttStart')}
          </button>
        </section>
      </div>
    )
  }

  if (result) {
    const bronze = TYPING_TEST_TIERS[result.level].bronze
    return (
      <div className="typing-test">
        {header}
        <section className="ui-card typing-test__panel">
          <h2>{t(lang, 'ttResult')}</h2>
          <dl className="typing-test__stats">
            <div>
              <dt>{t(lang, 'ttNetWpm')}</dt>
              <dd>{result.netWpm}</dd>
            </div>
            <div>
              <dt>{t(lang, 'ttAccuracy')}</dt>
              <dd>{result.accuracy}%</dd>
            </div>
            <div>
              <dt>{t(lang, 'ttTier')}</dt>
              <dd>{result.tier ? t(lang, TIER_LABEL[result.tier]) : '—'}</dd>
            </div>
          </dl>
          {!result.tier && <p>{tReplace(lang, 'ttNoTier', TYPING_TEST_MIN_ACCURACY, bronze)}</p>}
          <div className="typing-test__actions">
            <button type="button" className="ui-btn" onClick={() => begin(result.level)}>
              {t(lang, 'ttRetry')}
            </button>
            {bests[result.level] && (
              <Link
                href={`/typing-test/certificate?level=${result.level}`}
                className="ui-btn ui-btn--sun"
              >
                {t(lang, 'ttViewCert')}
              </Link>
            )}
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="typing-test" onClick={() => inputRef.current?.focus()}>
      {header}
      <div className="typing-test__timer" aria-live="polite">
        {gameState.startTime === null
          ? t(lang, 'ttPressToStart')
          : tReplace(lang, 'ttTimeLeft', Math.ceil(remaining))}
      </div>
      <WordDisplay gameState={gameState} />
      <input
        ref={inputRef}
        type="text"
        className="hidden-input"
        aria-label={t(lang, 'ttTitle')}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
      />
    </div>
  )
}
