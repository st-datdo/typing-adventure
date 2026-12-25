'use client'

import { useEffect, useRef, useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { t, tReplace } from '@typing-adventure/i18n'
import { useMultiplayer } from '@/hooks/useMultiplayer'
import { useSound } from '@/hooks/useSound'
import { useSpeech } from '@/hooks/useSpeech'
import { useSettingsStore } from '@/stores/settings-store'
import { RaceTrack } from '@/components/multiplayer/RaceTrack'
import { PlayerList } from '@/components/multiplayer/PlayerList'
import { CountdownTimer } from '@/components/multiplayer/CountdownTimer'
import { WordDisplay } from '@/components/game/WordDisplay'
import { Keyboard } from '@/components/game/Keyboard'
import { TopBar } from '@/components/ui/TopBar'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { startRaceReporter, type RaceReporter } from '@/lib/multiplayer/race-reporter'
import { createRaceState, typeRaceKey } from '@/lib/multiplayer/race-session'
import type { GameState, Level } from '@typing-adventure/game-engine'

interface KeyFlash {
  key: string
  correct: boolean
  id: number
}

export default function RacePage() {
  const router = useRouter()
  const { state, userId, setReady, sendProgress, sendFinish, leaveRoom, reset } = useMultiplayer()
  const { playCorrect, playWrong, playComplete } = useSound()
  const { speakLetter, speakWord } = useSpeech()
  const soundMode = useSettingsStore((s) => s.soundMode)
  const lang = useSettingsStore((s) => s.lang)

  const [gameState, setGameState] = useState<GameState>(() => createRaceState('', 'easy', null))
  const [localWpm, setLocalWpm] = useState(0)
  const [localAccuracy, setLocalAccuracy] = useState(100)
  const [finishTimeSeconds, setFinishTimeSeconds] = useState(0)
  const [myRank, setMyRank] = useState<number | null>(null)
  const [lastKeyFlash, setLastKeyFlash] = useState<KeyFlash | null>(null)
  const gameStateRef = useRef(gameState)
  const flashIdRef = useRef(0)
  const hiddenInputRef = useRef<HTMLInputElement | null>(null)
  const reporterRef = useRef<RaceReporter | null>(null)

  const finished = gameState.isFinished

  const updateGameState = useCallback((next: GameState) => {
    gameStateRef.current = next
    setGameState(next)
  }, [])

  // Redirect if no room
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!state.roomId && state.connected) {
      redirectTimerRef.current = setTimeout(() => {
        if (!state.roomId) router.push('/lobby')
      }, 500)
    } else if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current)
      redirectTimerRef.current = null
    }
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current)
    }
  }, [state.roomId, state.connected, router])

  // Focus hidden input
  const focusInput = useCallback(() => {
    hiddenInputRef.current?.focus()
  }, [])

  // Trigger key flash
  const doFlash = useCallback((char: string, isCorrect: boolean) => {
    const keyName = char === ' ' ? ' ' : char.toLowerCase()
    flashIdRef.current++
    setLastKeyFlash({ key: keyName, correct: isCorrect, id: flashIdRef.current })
  }, [])

  // Setup racing state
  useEffect(() => {
    if (state.status === 'RACING') {
      focusInput()
      const startTime = state.raceStartTime ?? Date.now()
      updateGameState(createRaceState(state.text, (state.level || 'easy') as Level, startTime))

      reporterRef.current = startRaceReporter({
        read: () => gameStateRef.current,
        onStats: (wpm, accuracy) => {
          setLocalWpm(wpm)
          setLocalAccuracy(accuracy)
        },
        sendProgress,
        sendFinish,
      })
    }

    return () => {
      reporterRef.current?.stop()
      reporterRef.current = null
    }
  }, [state.status])

  // Process a single character input
  const processChar = useCallback(
    (char: string) => {
      if (state.status !== 'RACING') return

      const result = typeRaceKey(gameStateRef.current, char, Date.now())
      if (!result) return

      updateGameState(result.state)
      doFlash(char, result.isCorrect)

      if (result.isCorrect) {
        playCorrect()

        // Speech based on soundMode setting
        if (soundMode === 'character' && char !== ' ') {
          speakLetter(char)
        } else if (soundMode === 'word' && result.completedWord) {
          speakWord(result.completedWord)
        }
      } else {
        playWrong()
      }

      if (result.finish) {
        playComplete()
        setFinishTimeSeconds(reporterRef.current?.finish() ?? result.finish.timeSeconds)
      }

      if (hiddenInputRef.current) hiddenInputRef.current.value = ''
    },
    [
      state.status,
      updateGameState,
      doFlash,
      playCorrect,
      playWrong,
      playComplete,
      soundMode,
      speakLetter,
      speakWord,
    ],
  )

  // Handle keyboard input
  useEffect(() => {
    if (state.status !== 'RACING' || finished) return

    const handleInput = (e: Event) => {
      const data = (e as InputEvent).data
      if (!data || data.length !== 1) return
      processChar(data)
    }

    const handleKeydown = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault()
        processChar(' ')
      }
    }

    const input = hiddenInputRef.current
    input?.addEventListener('input', handleInput)
    document.addEventListener('keydown', handleKeydown)

    return () => {
      input?.removeEventListener('input', handleInput)
      document.removeEventListener('keydown', handleKeydown)
    }
  }, [state.status, finished, processChar])

  // Compute rank on finish
  useEffect(() => {
    if (!finished || !userId || myRank !== null) return
    const othersFinishedBefore = state.players.filter(
      (p) => p.finished && p.userId !== userId && !p.disconnected,
    )
    setMyRank(othersFinishedBefore.length + 1)
  }, [finished, userId, myRank, state.players])

  // Handle virtual keyboard click
  const handleKeyClick = useCallback(
    (key: string) => {
      processChar(key)
      focusInput()
    },
    [processChar, focusInput],
  )

  const handleLeave = () => {
    leaveRoom()
    router.push('/lobby')
  }

  const handleBackToLobby = () => {
    reset()
    router.push('/lobby')
  }

  const medals = ['🥇', '🥈', '🥉', '4️⃣']

  // ── COUNTDOWN ──
  if (state.status === 'COUNTDOWN' && state.countdownSeconds !== null) {
    return (
      <div className="ui-page ui-page--narrow">
        <TopBar title={`🏁 ${t(lang, 'mpRoomTitle')}`} />
        <CountdownTimer seconds={state.countdownSeconds} />
        <section className="ui-card">
          <PlayerList players={state.players} currentUserId={userId} />
        </section>
      </div>
    )
  }

  // ── RACING ──
  if (state.status === 'RACING') {
    const othersStillRacing = state.players.filter(
      (p) => !p.finished && !p.disconnected && p.userId !== userId,
    )
    const otherPlayers = state.players.filter((p) => p.userId !== userId)

    return (
      <div className="ui-page mp-race-page" onClick={!finished ? focusInput : undefined}>
        <TopBar
          title={`🏁 ${t(lang, 'mpRoomTitle')}`}
          end={
            !finished && (
              <div className="mp-race-stats">
                <span className="mp-stat-pill">⚡ {localWpm} WPM</span>
                <span className="mp-stat-pill">🎯 {localAccuracy}%</span>
              </div>
            )
          }
        />

        <RaceTrack players={state.players} textLength={state.text.length} currentUserId={userId} />

        {!finished && (
          <>
            <WordDisplay gameState={gameState} />

            <input
              ref={hiddenInputRef}
              type="text"
              className="hidden-input"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              autoFocus
            />

            <Keyboard
              gameState={gameState}
              onKeyClick={handleKeyClick}
              lastKeyFlash={lastKeyFlash}
            />
          </>
        )}

        {finished && (
          <div className="ui-card mp-finish-card">
            <div className="mp-finish-medal">{medals[(myRank ?? 1) - 1] ?? `#${myRank}`}</div>
            <h2 className="mp-finish-heading">
              {myRank === 1
                ? t(lang, 'mpFinishFirst')
                : tReplace(lang, 'mpFinishRank', String(myRank))}
            </h2>

            <div className="mp-finish-stats">
              <div className="ui-card ui-card--inset mp-finish-stat">
                <span className="mp-finish-stat-value">{localWpm}</span>
                <span className="mp-finish-stat-label">{t(lang, 'lbColWpm')}</span>
              </div>
              <div className="ui-card ui-card--inset mp-finish-stat">
                <span className="mp-finish-stat-value">{localAccuracy}%</span>
                <span className="mp-finish-stat-label">{t(lang, 'lblAccuracy')}</span>
              </div>
              <div className="ui-card ui-card--inset mp-finish-stat">
                <span className="mp-finish-stat-value">{finishTimeSeconds.toFixed(1)}s</span>
                <span className="mp-finish-stat-label">{t(lang, 'lblTime')}</span>
              </div>
            </div>

            {otherPlayers.length > 0 && (
              <div className="mp-finish-waiting">
                <p className="mp-finish-waiting-text">
                  {othersStillRacing.length > 0
                    ? tReplace(lang, 'mpFinishWaiting', othersStillRacing.length)
                    : t(lang, 'mpFinishAllDone')}
                </p>
                <div className="mp-finish-others">
                  {otherPlayers.map((p) => {
                    const progress =
                      state.text.length > 0
                        ? Math.round((p.currentIndex / state.text.length) * 100)
                        : 0
                    return (
                      <div
                        key={p.userId}
                        className={`mp-finish-other-row ${p.finished ? 'mp-finish-other-done' : ''} ${p.disconnected ? 'mp-finish-other-dc' : ''}`}
                      >
                        <span className="mp-finish-other-avatar">{p.avatar}</span>
                        <span className="mp-finish-other-name">
                          {p.name}
                          {p.isHost && <span className="mp-host-badge mp-host-badge-sm">👑</span>}
                        </span>
                        <div className="mp-finish-other-bar">
                          <div
                            className="mp-finish-other-fill"
                            style={{ width: `${Math.min(progress, 100)}%` }}
                          />
                        </div>
                        <span className="mp-finish-other-pct">
                          {p.disconnected ? '⚠️' : p.finished ? '🏁' : `${progress}%`}
                        </span>
                        <span className="mp-finish-other-wpm">
                          {p.disconnected ? t(lang, 'mpDisconnected') : `${p.wpm} WPM`}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {otherPlayers.length === 0 && (
              <p className="mp-finish-waiting-text">{t(lang, 'mpFinishSummary')}</p>
            )}
          </div>
        )}
      </div>
    )
  }

  // ── FINISHED ──
  if (state.status === 'FINISHED' && state.results) {
    return (
      <div className="ui-page ui-page--narrow">
        <TopBar
          back={{ href: '/', label: t(lang, 'mpToGame') }}
          title={`🏁 ${t(lang, 'mpResults')}`}
        />
        <ol className="mp-results-table">
          {state.results.map((r, i) => {
            const player = state.players.find((p) => p.userId === r.userId)
            return (
              <li
                key={r.userId}
                className={`ui-card mp-result-row mp-result-rank-${i + 1} ${r.userId === userId ? 'mp-result-me' : ''}`}
              >
                <span className="mp-result-rank">{medals[i] ?? `#${i + 1}`}</span>
                <span className="mp-result-avatar">{player?.avatar ?? '🧒'}</span>
                <span className="mp-result-name">
                  {player?.name ?? t(lang, 'profilePlayer')}
                  {r.userId === userId && ` ${t(lang, 'lbYou')}`}
                </span>
                <span className="mp-result-stats">
                  <span className="mp-result-wpm">{r.wpm} WPM</span>
                  <span className="mp-result-acc">{r.accuracy}%</span>
                  <span className="mp-result-time">
                    {r.finishTime ? `${r.finishTime.toFixed(1)}s` : t(lang, 'mpNotFinished')}
                  </span>
                </span>
              </li>
            )
          })}
        </ol>
        <div className="mp-actions">
          <button className="ui-btn ui-btn--go ui-btn--lg" onClick={handleBackToLobby}>
            🏠 {t(lang, 'mpBackToLobby')}
          </button>
          <Link href="/" className="ui-btn">
            ← {t(lang, 'mpToGame')}
          </Link>
        </div>
      </div>
    )
  }

  if (!state.connected && !state.roomId) {
    return <LoadingScreen icon="🏁" label={t(lang, 'mpConnecting')} lang={lang} />
  }

  // ── WAITING ──
  return (
    <div className="ui-page ui-page--narrow">
      <TopBar
        back={{ onClick: handleLeave, label: t(lang, 'mpLeaveRoom') }}
        title={`🏁 ${t(lang, 'mpWaitingStart')}`}
      />

      {state.code && (
        <div className="mp-room-code-wrap">
          <span className="mp-room-code-label">{t(lang, 'mpRoomCode')}</span>
          <span className="mp-room-code">{state.code}</span>
        </div>
      )}

      <section className="ui-card">
        <PlayerList players={state.players} currentUserId={userId} />
      </section>

      <div className="mp-actions">
        <button className="ui-btn ui-btn--go ui-btn--lg" onClick={setReady}>
          ✋ {t(lang, 'mpReadyButton')}
        </button>
        <button className="ui-btn ui-btn--danger" onClick={handleLeave}>
          🚪 {t(lang, 'mpLeaveRoom')}
        </button>
      </div>

      {state.error && (
        <p className="mp-error" role="alert">
          {state.error}
        </p>
      )}
    </div>
  )
}
