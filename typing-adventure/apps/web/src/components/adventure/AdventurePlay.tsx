'use client'

import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { CAMPAIGN_UNLOCK_STARS, createCampaignState } from '@typing-adventure/game-engine'
import type { CampaignStage, GameResult, GameState, Lang } from '@typing-adventure/game-engine'
import { t, tReplace } from '@typing-adventure/i18n'
import type { TranslationKey } from '@typing-adventure/i18n'
import { TopBar } from '@/components/ui/TopBar'
import { Keyboard } from '@/components/game/Keyboard'
import { Stars } from '@/components/games/Stars'
import { useSound } from '@/hooks/useSound'
import { pressAdventureKey } from '@/lib/adventure-press'
import { localToday } from '@/lib/little/today'
import { useSettingsStore } from '@/stores/settings-store'

const WORD_COUNT = 12

interface AdventurePlayProps {
  stage: CampaignStage
  lang: Lang
  onFinish: (stars: number) => void
  onBack: () => void
  onNext?: () => void
}

interface KeyFlash {
  key: string
  correct: boolean
  id: number
}

function newState(stage: CampaignStage): GameState {
  return createCampaignState(stage.id, WORD_COUNT, Math.random)
}

function charClass(char: string, i: number, currentIndex: number): string {
  let cls = 'char'
  if (char === ' ') cls += ' char--space'
  if (i < currentIndex) cls += ' char--correct'
  else if (i === currentIndex) cls += ' char--active'
  else cls += ' char--pending'
  return cls
}

function TextLine({ state }: { state: GameState }) {
  const groups: { start: number; chars: string[] }[] = []
  state.text.split('').forEach((char, i) => {
    const last = groups[groups.length - 1]
    if (!last || char === ' ' || last.chars[0] === ' ') groups.push({ start: i, chars: [char] })
    else last.chars.push(char)
  })
  return (
    <div className="word-display adv-text">
      {groups.map((g) => (
        <span key={g.start} className="word">
          {g.chars.map((char, j) => {
            const i = g.start + j
            return (
              <span key={i} className={charClass(char, i, state.currentIndex)}>
                {char === ' ' ? ' ' : char}
              </span>
            )
          })}
        </span>
      ))}
    </div>
  )
}

export function AdventurePlay({ stage, lang, onFinish, onBack, onNext }: AdventurePlayProps) {
  const [gameState, setGameState] = useState<GameState>(() => newState(stage))
  const [result, setResult] = useState<GameResult | null>(null)
  const [flash, setFlash] = useState<KeyFlash | null>(null)
  const stateRef = useRef(gameState)
  const flashId = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const { play } = useSound()

  const focusInput = useCallback(() => inputRef.current?.focus(), [])

  useEffect(() => {
    focusInput()
  }, [focusInput])

  const press = useCallback(
    (char: string) => {
      const pressed = pressAdventureKey(
        stateRef.current,
        char,
        Date.now(),
        localToday(),
        useSettingsStore.getState().dailyGoalMinutes,
      )
      if (!pressed) return
      const { next, isCorrect, goalReached, result: finished } = pressed
      if (goalReached) play('fanfare')
      stateRef.current = next
      setGameState(next)
      flashId.current += 1
      setFlash({
        key: char === ' ' ? ' ' : char.toLowerCase(),
        correct: isCorrect,
        id: flashId.current,
      })
      if (finished) {
        setResult(finished)
        onFinish(finished.stars)
      }
    },
    [onFinish, play],
  )

  const restart = () => {
    const fresh = newState(stage)
    stateRef.current = fresh
    setGameState(fresh)
    setResult(null)
    setFlash(null)
    setTimeout(focusInput, 0)
  }

  const onInput = (e: FormEvent<HTMLInputElement>) => {
    const data = (e.nativeEvent as InputEvent).data
    if (data && data.length === 1 && data !== ' ') press(data)
    e.currentTarget.value = ''
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== ' ') return
    e.preventDefault()
    press(' ')
  }

  const title = stage.titleKey
    ? t(lang, stage.titleKey as TranslationKey)
    : tReplace(lang, 'advNewKeys', stage.newKeysLabel)
  const passed = result !== null && result.stars >= CAMPAIGN_UNLOCK_STARS

  return (
    <div className="adv-play">
      <TopBar back={{ onClick: onBack, label: t(lang, 'advBackToMap') }} title={title} />
      {stage.introKey && <p className="adv-intro">{t(lang, stage.introKey as TranslationKey)}</p>}
      {result === null ? (
        <>
          <section className="word-display-section adv-board" onClick={focusInput}>
            <TextLine state={gameState} />
            <input
              ref={inputRef}
              className="adv-hidden-input"
              aria-label={t(lang, 'advTypeHint')}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              onInput={onInput}
              onKeyDown={onKeyDown}
            />
            <p className="adv-hint">{t(lang, 'advTypeHint')}</p>
          </section>
          <Keyboard
            gameState={gameState}
            onKeyClick={(key) => {
              if (key.length === 1) press(key)
              focusInput()
            }}
            lastKeyFlash={flash}
          />
        </>
      ) : (
        <section className="adv-result" aria-live="polite">
          <Stars n={result.stars} size="lg" animate />
          <p className="adv-result-stats">
            {tReplace(lang, 'advResultWpm', result.wpm)} ·{' '}
            {tReplace(lang, 'advResultAccuracy', result.accuracy)}
          </p>
          <p className="adv-result-msg">
            {passed ? (onNext ? t(lang, 'advUnlocked') : '') : t(lang, 'advNeedStars')}
          </p>
          <div className="adv-result-actions">
            <button type="button" className="ui-btn" onClick={restart}>
              {t(lang, 'advRetry')}
            </button>
            {passed && onNext && (
              <button type="button" className="ui-btn ui-btn--sun" onClick={onNext}>
                {t(lang, 'advNext')}
              </button>
            )}
            <button type="button" className="ui-btn" onClick={onBack}>
              {t(lang, 'advBackToMap')}
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
