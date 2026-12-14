'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createDictation,
  dictationBackspace,
  dictationHint,
  dictationReplay,
  dictationSubmit,
  dictationType,
  getDictationResult,
  getDictationSlots,
  getDictationWord,
  parseDictationWords,
} from '@typing-adventure/game-engine'
import type {
  DictationAnswer,
  DictationResult,
  DictationState,
} from '@typing-adventure/game-engine'
import { t, tReplace } from '@typing-adventure/i18n'
import { useSettingsStore } from '@/stores/settings-store'
import { useGamesStore } from '@/stores/games-store'
import { useLetterKeys } from '@/hooks/useLetterKeys'
import type { LittleVoice } from '@/hooks/useLittleVoice'
import { BigKeyboard } from '@/components/little/BigKeyboard'
import { Mascot } from '@/components/little/Mascot'
import { CustomTextModal } from '@/components/game/CustomTextModal'
import { DictationReview } from './DictationReview'
import { Stars } from './Stars'

const FEEDBACK_MS = 1800
const FLASH_MS = 400

interface DictationGameProps {
  voice: LittleVoice
  onBack: () => void
}

type Phase = 'intro' | 'play' | 'end'

export function DictationGame({ voice, onBack }: DictationGameProps) {
  const lang = useSettingsStore((s) => s.lang)
  const soundEnabled = useSettingsStore((s) => s.soundEnabled)
  const setSoundEnabled = useSettingsStore((s) => s.setSoundEnabled)
  const [phase, setPhase] = useState<Phase>('intro')
  const [customWords, setCustomWords] = useState<string[] | null>(null)
  const [listOpen, setListOpen] = useState(false)
  const [noVoice, setNoVoice] = useState(false)
  const [game, setGame] = useState<DictationState>(() => createDictation(Math.random))
  const [feedback, setFeedback] = useState<DictationAnswer | null>(null)
  const [pressed, setPressed] = useState<{ key: string; id: number } | null>(null)
  const [result, setResult] = useState<(DictationResult & { newBest: boolean }) | null>(null)
  const gameRef = useRef(game)
  const busyRef = useRef(false)
  const flashRef = useRef(0)
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([])

  const later = useCallback((fn: () => void, ms: number) => {
    timersRef.current.push(setTimeout(fn, ms))
  }, [])

  useEffect(() => {
    setNoVoice(!('speechSynthesis' in window))
    return () => {
      timersRef.current.forEach(clearTimeout)
      timersRef.current = []
    }
  }, [])

  const update = useCallback((next: DictationState) => {
    gameRef.current = next
    setGame(next)
  }, [])

  const start = () => {
    if (!soundEnabled) return
    voice.unlockAudio()
    const words = customWords && customWords.length > 0 ? customWords : undefined
    const fresh = createDictation(Math.random, words)
    busyRef.current = false
    update(fresh)
    setFeedback(null)
    setResult(null)
    setPhase('play')
    const first = getDictationWord(fresh)
    if (first) voice.word(first)
  }

  const handleLetter = useCallback(
    (key: string) => {
      if (phase !== 'play' || busyRef.current) return
      const before = gameRef.current
      const next = dictationType(before, key)
      if (next === before) return
      update(next)
      voice.sound('pop')
      flashRef.current += 1
      const id = flashRef.current
      setPressed({ key, id })
      later(() => setPressed((p) => (p?.id === id ? null : p)), FLASH_MS)
    },
    [phase, voice, later, update],
  )

  const replay = useCallback(() => {
    if (phase !== 'play' || busyRef.current || !soundEnabled) return
    const { state, allowed } = dictationReplay(gameRef.current)
    if (!allowed) {
      voice.sound('boing')
      return
    }
    update(state)
    const word = getDictationWord(state)
    if (word) voice.word(word)
  }, [phase, voice, update, soundEnabled])

  const hint = useCallback(() => {
    if (phase !== 'play' || busyRef.current) return
    update(dictationHint(gameRef.current))
  }, [phase, update])

  const erase = useCallback(() => {
    if (phase !== 'play' || busyRef.current) return
    update(dictationBackspace(gameRef.current))
  }, [phase, update])

  const submit = useCallback(() => {
    if (phase !== 'play' || busyRef.current) return
    const { state, answer } = dictationSubmit(gameRef.current)
    if (!answer) return
    busyRef.current = true
    setFeedback(answer)
    voice.sound(answer.correct ? 'sparkle' : 'boing')
    if (!answer.correct) voice.word(answer.word)
    later(() => {
      busyRef.current = false
      setFeedback(null)
      update(state)
      if (state.finished) {
        const r = getDictationResult(state)
        const { newBest } = useGamesStore.getState().recordResult('dictation', r.stars)
        setResult({ ...r, newBest })
        setPhase('end')
        voice.sound('fanfare')
        return
      }
      const next = getDictationWord(state)
      if (next) voice.word(next, false)
    }, FEEDBACK_MS)
  }, [phase, voice, later, update])

  useLetterKeys(handleLetter, phase === 'play')

  useEffect(() => {
    if (phase !== 'play') return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      if (e.key === 'Backspace') {
        e.preventDefault()
        erase()
      } else if (e.key === 'Enter') {
        e.preventDefault()
        submit()
      } else if (e.key === ' ') {
        e.preventDefault()
        replay()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phase, erase, submit, replay])

  const slots = getDictationSlots(game)
  const total = game.words.length
  const position = Math.min(game.wordIndex + 1, total)

  return (
    <div className="little-screen games-play games-dictation">
      <header className="little-top">
        <button
          type="button"
          className="little-chip"
          aria-label={t(lang, 'gameMenu')}
          onClick={onBack}
        >
          ⬅️
        </button>
        <h1 className="little-title">🎧 {t(lang, 'gameDictation')}</h1>
        <span className="games-counter">{phase === 'intro' ? '' : `${position}/${total}`}</span>
      </header>

      {phase === 'intro' && (
        <div className="games-intro">
          <Mascot mood="wave">{t(lang, 'gameDictationIntro')}</Mascot>
          {noVoice && <p className="dictation-warn">⚠️ {t(lang, 'gameDictationNoVoice')}</p>}
          {!soundEnabled && (
            <p className="dictation-warn" role="alert">
              🔇 {t(lang, 'gameDictationSoundOff')}
            </p>
          )}
          {customWords !== null &&
            (customWords.length > 0 ? (
              <p className="dictation-list-info">
                📝 {tReplace(lang, 'gameDictationListCount', customWords.length)}
              </p>
            ) : (
              <p className="dictation-warn">⚠️ {t(lang, 'gameDictationListEmpty')}</p>
            ))}
          <div className="little-home-actions">
            {soundEnabled ? (
              <button type="button" className="little-btn little-btn--go" onClick={start}>
                ▶ {t(lang, 'gameStart')}
              </button>
            ) : (
              <button
                type="button"
                className="little-btn little-btn--go"
                onClick={() => setSoundEnabled(true)}
              >
                🔊 {t(lang, 'gameDictationSoundOn')}
              </button>
            )}
            <button
              type="button"
              className="little-btn little-btn--soft"
              onClick={() => setListOpen(true)}
            >
              📝 {t(lang, 'gameDictationList')}
            </button>
          </div>
        </div>
      )}

      {phase === 'play' && (
        <>
          <div className="little-card-wrap">
            <div className="little-card little-card--word dictation-card">
              <div className="little-tiles dictation-tiles">
                {(feedback ? [...feedback.typed] : slots).map((ch, i) => {
                  const cls = `little-tile dictation-tile ${ch ? 'little-tile--done' : ''} ${
                    !feedback && i === game.typed.length ? 'little-tile--now' : ''
                  } ${feedback ? (feedback.correct ? 'dictation-tile--ok' : 'dictation-tile--bad') : ''}`
                  return (
                    <span key={i} className={cls}>
                      {ch ? ch.toUpperCase() : ''}
                    </span>
                  )
                })}
              </div>
              {feedback && (
                <p
                  className={`dictation-feedback ${feedback.correct ? 'dictation-feedback--ok' : 'dictation-feedback--bad'}`}
                  role="status"
                >
                  {feedback.correct ? (
                    <>✅ {t(lang, 'gameDictationCorrect')}</>
                  ) : (
                    <>
                      ❌ {t(lang, 'gameDictationWrong')} <strong>{feedback.word}</strong>
                    </>
                  )}
                </p>
              )}
              <div className="dictation-actions">
                <button
                  type="button"
                  className="little-btn little-btn--soft"
                  disabled={game.replaysLeft <= 0 || feedback !== null}
                  onClick={replay}
                >
                  🔊 {tReplace(lang, 'gameDictationReplay', game.replaysLeft)}
                </button>
                <button
                  type="button"
                  className="little-btn little-btn--soft"
                  disabled={game.hinted || feedback !== null}
                  onClick={hint}
                >
                  💡 {t(lang, 'gameDictationHint')}
                </button>
                <button
                  type="button"
                  className="little-btn little-btn--soft"
                  disabled={feedback !== null}
                  onClick={erase}
                >
                  ⌫ {t(lang, 'gameDictationErase')}
                </button>
                <button
                  type="button"
                  className="little-btn little-btn--go"
                  disabled={game.typed.length === 0 || feedback !== null}
                  onClick={submit}
                >
                  ✅ {t(lang, 'gameDictationSubmit')}
                </button>
              </div>
              <p className="dictation-keys">{t(lang, 'gameDictationKeys')}</p>
            </div>
          </div>
          <BigKeyboard
            target={null}
            hintLevel={0}
            wrongKey={null}
            pressedKey={pressed}
            onPress={handleLetter}
          />
        </>
      )}

      {phase === 'end' && result && (
        <div className="games-end">
          <Mascot mood="happy">
            {tReplace(lang, 'gameDictationResult', result.correct, result.total)}
            {result.newBest && (
              <>
                <br />
                🏆 {t(lang, 'gameNewBest')}
              </>
            )}
          </Mascot>
          <div className="games-end-stars">
            <Stars n={result.stars} />
          </div>
          <p className="dictation-score">
            {tReplace(lang, 'gameDictationAccuracy', result.score, result.charAccuracy)}
          </p>
          <DictationReview mistakes={result.mistakes} />
          <div className="little-home-actions">
            <button type="button" className="little-btn little-btn--go" onClick={start}>
              🔁 {t(lang, 'gameAgain')}
            </button>
            <button type="button" className="little-btn little-btn--soft" onClick={onBack}>
              🎮 {t(lang, 'gameMenu')}
            </button>
          </div>
        </div>
      )}

      {listOpen && (
        <CustomTextModal
          onStart={(text) => {
            setCustomWords(parseDictationWords(text))
            setListOpen(false)
          }}
          onClose={() => setListOpen(false)}
        />
      )}
    </div>
  )
}
