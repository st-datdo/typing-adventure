'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  LESSONS,
  METEOR_LIVES,
  METEOR_WAVES,
  createMeteorGame,
  meteorStars,
  tickMeteors,
  typeMeteor,
} from '@typing-adventure/game-engine'
import type { MeteorGameState } from '@typing-adventure/game-engine'
import { t, tReplace } from '@typing-adventure/i18n'
import type { TranslationKey } from '@typing-adventure/i18n'
import { useSettingsStore } from '@/stores/settings-store'
import { useGamesStore } from '@/stores/games-store'
import { useLetterKeys } from '@/hooks/useLetterKeys'
import type { LittleVoice } from '@/hooks/useLittleVoice'
import { BigKeyboard } from '@/components/little/BigKeyboard'
import { Mascot } from '@/components/little/Mascot'
import { Stars } from './Stars'

const MAX_FRAME_MS = 100
const BLAST_EFFECT_MS = 500
const FLASH_MS = 400
const END_DELAY_MS = 700
const TRAVEL_PAD_PX = 70

function lessonChars(id: string): string {
  const lesson = LESSONS.find((l) => l.id === id)
  if (!lesson) throw new Error(`Unknown lesson: ${id}`)
  return lesson.chars
}

export const METEOR_KEY_GROUPS: { label: TranslationKey; chars: string }[] = [
  { label: 'gameMeteorKeysHome', chars: lessonChars('home') },
  { label: 'gameMeteorKeysTop', chars: lessonChars('top') },
  { label: 'gameMeteorKeysBottom', chars: lessonChars('bottom') },
  { label: 'gameMeteorKeysAll', chars: lessonChars('all') },
]

function skyTop(y: number): string {
  return `calc(${y} * (100% - ${TRAVEL_PAD_PX}px))`
}

interface BlastEffect {
  id: number
  x: number
  y: number
}

interface MeteorGameProps {
  voice: LittleVoice
  onBack: () => void
}

type Phase = 'intro' | 'play' | 'end'

export function MeteorGame({ voice, onBack }: MeteorGameProps) {
  const lang = useSettingsStore((s) => s.lang)
  const [phase, setPhase] = useState<Phase>('intro')
  const [group, setGroup] = useState(METEOR_KEY_GROUPS.length - 1)
  const [game, setGame] = useState<MeteorGameState>(() => createMeteorGame())
  const [blasts, setBlasts] = useState<BlastEffect[]>([])
  const [pressed, setPressed] = useState<{ key: string; id: number } | null>(null)
  const [missed, setMissed] = useState<{ key: string; id: number } | null>(null)
  const [result, setResult] = useState<{ stars: number; newBest: boolean } | null>(null)
  const gameRef = useRef(game)
  const flashRef = useRef(0)
  const endedRef = useRef(false)
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([])

  const later = useCallback((fn: () => void, ms: number) => {
    timersRef.current.push(setTimeout(fn, ms))
  }, [])

  useEffect(() => {
    voice.say([{ text: t(lang, 'gameMeteorIntro'), lang }])
    return () => {
      timersRef.current.forEach(clearTimeout)
      timersRef.current = []
    }
  }, [voice, lang])

  const finish = useCallback(
    (state: MeteorGameState) => {
      if (endedRef.current) return
      endedRef.current = true
      const stars = meteorStars(state)
      const { newBest } = useGamesStore.getState().recordResult('meteor', stars)
      setResult({ stars, newBest })
      later(() => {
        setPhase('end')
        voice.sound('fanfare')
        voice.say([{ text: tReplace(lang, 'gameMeteorResult', state.destroyed), lang }])
        if (newBest) voice.lines(['gameNewBest'], false)
      }, END_DELAY_MS)
    },
    [voice, later, lang],
  )

  useEffect(() => {
    if (phase !== 'play') return
    let frame = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(MAX_FRAME_MS, now - last)
      last = now
      const before = gameRef.current
      const next = tickMeteors(before, dt, Math.random)
      if (next !== before) {
        gameRef.current = next
        setGame(next)
        if (next.lives < before.lives) voice.sound('wrong')
        if (next.finished) finish(next)
      }
      if (!next.finished) frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [phase, voice, finish])

  const start = () => {
    voice.unlockAudio()
    voice.stop()
    const fresh = createMeteorGame(METEOR_KEY_GROUPS[group].chars.split(''))
    gameRef.current = fresh
    endedRef.current = false
    setGame(fresh)
    setBlasts([])
    setResult(null)
    setPhase('play')
  }

  const handleKey = useCallback(
    (key: string) => {
      if (phase !== 'play') return
      const before = gameRef.current
      if (before.finished) return
      const { state, result: hit, meteor } = typeMeteor(before, key)
      if (!hit) return
      flashRef.current += 1
      const id = flashRef.current
      gameRef.current = state
      setGame(state)
      if (hit === 'miss') {
        voice.sound('boing')
        setMissed({ key, id })
        later(() => setMissed((m) => (m?.id === id ? null : m)), FLASH_MS)
        return
      }
      setPressed({ key, id })
      later(() => setPressed((p) => (p?.id === id ? null : p)), FLASH_MS)
      if (hit === 'lock' && meteor) voice.word(meteor.word)
      if (hit === 'destroy' && meteor) {
        voice.sound('pop')
        setBlasts((list) => [...list, { id, x: meteor.x, y: meteor.y }])
        later(() => setBlasts((list) => list.filter((b) => b.id !== id)), BLAST_EFFECT_MS)
      } else {
        voice.note(key)
      }
      if (state.finished) finish(state)
    },
    [phase, voice, later, finish],
  )

  useLetterKeys(handleKey, phase === 'play')

  return (
    <div className="little-screen games-play games-meteor">
      <header className="little-top">
        <button
          type="button"
          className="little-chip"
          aria-label={t(lang, 'gameMenu')}
          onClick={onBack}
        >
          ⬅️
        </button>
        <h1 className="little-title">☄️ {t(lang, 'gameMeteor')}</h1>
        {phase === 'play' && (
          <span className="games-counter">
            {tReplace(lang, 'gameMeteorWave', game.wave, METEOR_WAVES)}
          </span>
        )}
      </header>

      {phase === 'intro' && (
        <div className="games-intro">
          <Mascot mood="wave">{t(lang, 'gameMeteorIntro')}</Mascot>
          <div
            className="games-meteor-keys"
            role="radiogroup"
            aria-label={t(lang, 'gameMeteorKeys')}
          >
            {METEOR_KEY_GROUPS.map((g, i) => (
              <button
                key={g.label}
                type="button"
                role="radio"
                aria-checked={group === i}
                className={`little-btn little-btn--soft games-meteor-key${group === i ? ' games-meteor-key--on' : ''}`}
                onClick={() => setGroup(i)}
              >
                {t(lang, g.label)}
              </button>
            ))}
          </div>
          <button type="button" className="little-btn little-btn--go" onClick={start}>
            ▶ {t(lang, 'gameStart')}
          </button>
        </div>
      )}

      {phase === 'play' && (
        <>
          <div className="games-meteor-hud" aria-hidden>
            <span className="games-meteor-lives">
              {Array.from({ length: METEOR_LIVES }, (_, i) => (i < game.lives ? '❤️' : '🤍')).join(
                ' ',
              )}
            </span>
            <span className="games-meteor-score">{game.score}</span>
          </div>
          <div className="games-sky games-meteor-sky" aria-live="off">
            {game.meteors.map((m) => (
              <div
                key={m.id}
                className={`games-meteor-item${m.id === game.lockedId ? ' games-meteor-item--locked' : ''}`}
                style={{ left: `${m.x * 100}%`, top: skyTop(m.y) }}
              >
                <span className="games-meteor-done">{m.word.slice(0, m.typed)}</span>
                <span>{m.word.slice(m.typed)}</span>
              </div>
            ))}
            {blasts.map((b) => (
              <div
                key={b.id}
                className="games-pop games-meteor-blast"
                style={{ left: `${b.x * 100}%`, top: skyTop(b.y) }}
                aria-hidden
              >
                💥
              </div>
            ))}
            <div className="games-meteor-ground" aria-hidden />
          </div>
          <BigKeyboard
            target={null}
            hintLevel={0}
            wrongKey={missed}
            pressedKey={pressed}
            onPress={handleKey}
          />
        </>
      )}

      {phase === 'end' && result && (
        <div className="games-end">
          <Mascot mood="happy">
            {tReplace(lang, 'gameMeteorResult', game.destroyed)}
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
    </div>
  )
}
