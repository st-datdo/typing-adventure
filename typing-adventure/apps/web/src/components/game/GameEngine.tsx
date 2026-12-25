'use client'

import { useEffect, useCallback, useState, useRef, type CSSProperties } from 'react'
import { useSession, signOut } from 'next-auth/react'
import dynamic from 'next/dynamic'
import { useAccuracyGoal } from '@/hooks/useAccuracyGoal'
import { useGameEngine } from '@/hooks/useGameEngine'
import { useGameStore } from '@/stores/game-store'
import { useSettingsStore } from '@/stores/settings-store'
import { WordDisplay } from './WordDisplay'
import { Keyboard } from './Keyboard'
import { HandGuide } from './HandGuide'
import { StatsBar } from './StatsBar'
import { CelebrationModal } from './CelebrationModal'
import { GhostMarker } from './GhostMarker'
import { SideNav } from '@/components/layout/SideNav'
import { SettingsPanel } from '@/components/settings/SettingsPanel'
import { HistoryPanel } from '@/components/history/HistoryPanel'
import { AchievementGrid } from '@/components/achievements/AchievementGrid'
import { CustomTextModal } from './CustomTextModal'
import { LessonIntro } from './LessonIntro'
import { TelexPrompt } from './TelexPrompt'
import { ImeNotice } from './ImeNotice'
import { PostureGuideView } from './PostureGuide'
import { BreakReminderView } from './BreakReminder'
import { GuestBanner } from '@/components/auth/GuestBanner'
import { SyncIndicator } from '@/components/auth/SyncIndicator'
import { TopBar } from '@/components/ui/TopBar'
import { Icon } from '@/components/ui/icons/Icon'
import { SceneBackdrop } from '@/components/decor/SceneBackdrop'
import { OwlDock } from './fx/OwlDock'
import { useFxStore } from '@/stores/fx-store'
import { ComboLabel } from './fx/ComboLabel'
import { ComboAnnouncer } from './ComboAnnouncer'
import { shouldCaptureBackspace, shouldCaptureSpace } from '@/lib/game-input'
import { isImeInput } from '@/lib/ime-detect'

import type { StudentAssignment } from '@/lib/api/assignments'
import { saveSession, getStats, getHistory } from '@/lib/api/sessions'
import { syncAchievementsAfterGame, syncAchievementsOnLogin } from '@/lib/achievement-sync'
import { useRecordsStore } from '@/stores/records-store'
import { t } from '@typing-adventure/i18n'
import {
  getTelexPrompt,
  isBreakDue,
  isDailyGoalMet,
  isLockedByGoal,
  isModeAllowed,
  resolveGhostWpm,
  supportsGhost,
} from '@typing-adventure/game-engine'
import { useAccuracyGoalStore } from '@/stores/accuracy-goal-store'
import { useDailyGoalStore } from '@/stores/daily-goal-store'
import { clearUserLocalStores } from '@/stores/clear-user-stores'
import Link from 'next/link'
import { localToday } from '@/lib/little/today'
import { DailyGoalStatus } from './DailyGoalStatus'
import type { GameMode, Level } from '@typing-adventure/game-engine'

const loadTierRunner = () => import('./fx/TierRunner')
const loadFxBackdrop = () => import('./fx/FxBackdrop')
const loadTierConfetti = () => import('./fx/TierConfetti')
const TierRunner = dynamic(() => loadTierRunner().then((m) => m.TierRunner), { ssr: false })
const FxBackdrop = dynamic(() => loadFxBackdrop().then((m) => m.FxBackdrop), { ssr: false })
const TierConfetti = dynamic(() => loadTierConfetti().then((m) => m.TierConfetti), {
  ssr: false,
})

function whenIdle(cb: () => void): () => void {
  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
    cancelIdleCallback?: (id: number) => void
  }
  if (w.requestIdleCallback) {
    const id = w.requestIdleCallback(cb, { timeout: 1500 })
    return () => w.cancelIdleCallback?.(id)
  }
  const t = setTimeout(cb, 300)
  return () => clearTimeout(t)
}

const enter = (i: number) => ({ '--i': i }) as CSSProperties

type Panel =
  | 'none'
  | 'settings'
  | 'history'
  | 'achievements'
  | 'customText'
  | 'posture'
  | 'lessonIntro'
  | 'break'
  | 'ime'

const HIDDEN_INPUT_PAD = ' '

export function GameEngine() {
  const {
    gameState,
    result,
    showCelebration,
    handleKeypress,
    handleBackspace,
    playAgain,
    hiddenInputRef,
  } = useGameEngine()

  const { data: session } = useSession()
  const gameStore = useGameStore()
  const settings = useSettingsStore()
  const recordsStore = useRecordsStore()
  const goalCelebratedAt = useDailyGoalStore((s) => s.celebratedAt)
  const today = localToday()
  const goalMet = useDailyGoalStore((s) => isDailyGoalMet(s.progress, today))
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'saved' | 'offline'>('idle')
  const [panel, setPanel] = useState<Panel>('none')
  const minAccuracy = useAccuracyGoal(session?.user?.id ?? null, panel === 'lessonIntro')
  const missStreak = useAccuracyGoalStore((s) => s.missStreaks[gameState.lessonIndex] ?? 0)
  const [navOpen, setNavOpen] = useState(false)
  const imeBlockedRef = useRef(false)
  const playedSecondsRef = useRef(0)
  const [breakPlayedMinutes, setBreakPlayedMinutes] = useState<number | null>(null)
  const [introPending, setIntroPending] = useState(false)
  const fxPop = useFxStore((s) => s.pop)
  const fxWord = useFxStore((s) => s.word)
  const fxSuper = useFxStore((s) => s.superMode)
  const fxSky = useFxStore((s) => s.sky)

  useEffect(
    () =>
      whenIdle(() => {
        loadTierRunner()
        loadFxBackdrop()
        loadTierConfetti().then((m) => m.prefetchCanvas())
      }),
    [],
  )
  const flashIdRef = useRef(0)
  const [lastKeyFlash, setLastKeyFlash] = useState<{
    key: string
    correct: boolean
    id: number
  } | null>(null)
  const profileLoadedRef = useRef<string | null>(null)
  const [selectedWordPackId, setSelectedWordPackId] = useState<string | null>(null)
  const [selectedWordPackWords, setSelectedWordPackWords] = useState<string[] | undefined>(
    undefined,
  )
  const [ghostWpm, setGhostWpm] = useState<number | null>(null)

  useEffect(() => {
    if (gameState.startTime !== null) return
    setGhostWpm(
      supportsGhost(gameState.gameMode)
        ? resolveGhostWpm(
            settings.ghostSource,
            gameState.level,
            recordsStore.records,
            recordsStore.history,
          )
        : null,
    )
  }, [
    gameState.startTime,
    gameState.text,
    gameState.gameMode,
    gameState.level,
    settings.ghostSource,
    recordsStore.records,
    recordsStore.history,
  ])

  useEffect(() => {
    if (!session?.user) {
      profileLoadedRef.current = null
      return
    }
    const userId = session.user.id
    if (!userId) return
    if (profileLoadedRef.current === userId) return
    profileLoadedRef.current = userId
    void syncAchievementsOnLogin()

    // Load records + history from DB
    Promise.all([getStats(), getHistory(1, 100)]).then(([statsRes, historyRes]) => {
      if (!statsRes.success || !statsRes.data) return
      const serverHistory =
        historyRes.success && historyRes.data
          ? historyRes.data.map((s) => ({
              date: new Date(s.createdAt).toISOString(),
              level: s.level as Level,
              wpm: s.wpm,
              cps: s.cps,
              accuracy: s.accuracy,
              time: s.timeSeconds,
              wordCount: s.wordCount,
              score: s.score,
              stars: s.stars,
              maxCombo: s.maxCombo ?? 0,
            }))
          : []
      recordsStore.loadFromServer(statsRes.data, serverHistory)
    })
  }, [session])

  // Sign out handler: clear all local stores
  const handleSignOut = useCallback(() => {
    signOut().then(() => {
      clearUserLocalStores()
    })
  }, [])

  // Save result to server when game finishes (if logged in)
  useEffect(() => {
    if (!result || !showCelebration || !session) return
    setSyncStatus('syncing')
    saveSession({
      gameMode: gameState.gameMode,
      level: gameState.level,
      wpm: result.wpm,
      cps: result.cps,
      accuracy: result.accuracy,
      score: result.score,
      stars: result.stars,
      timeSeconds: result.timeSeconds,
      wordCount: result.wordCount,
      maxCombo: result.maxCombo,
      mistakeMap: result.mistakeMap,
    })
      .then((res) => {
        setSyncStatus(res.success ? 'saved' : 'offline')
        if (res.success) void syncAchievementsAfterGame()
      })
      .catch(() => {
        setSyncStatus('offline')
      })
  }, [result, showCelebration, session])

  useEffect(() => {
    if (!useSettingsStore.getState().postureSeen) {
      setPanel((p) => (p === 'none' ? 'posture' : p))
    }
  }, [])

  useEffect(() => {
    if (!result || !showCelebration) return
    playedSecondsRef.current += result.timeSeconds
    if (isBreakDue(playedSecondsRef.current, useSettingsStore.getState().breakMinutes)) {
      setBreakPlayedMinutes(Math.floor(playedSecondsRef.current / 60))
    }
  }, [result, showCelebration])

  useEffect(() => {
    if (!introPending || navOpen || panel !== 'none') return
    setIntroPending(false)
    setPanel('lessonIntro')
  }, [introPending, navOpen, panel])

  useEffect(() => {
    if (breakPlayedMinutes !== null && !showCelebration && !navOpen && panel === 'none') {
      setPanel('break')
    }
  }, [breakPlayedMinutes, showCelebration, navOpen, panel])

  // Flash key helper — reads fresh state from store
  const doFlash = useCallback((char: string) => {
    const { gameState: gs } = useGameStore.getState()
    const expected = gs.text[gs.currentIndex]
    if (expected === undefined) return
    const isCorrect = char === expected
    const keyName = char === ' ' ? ' ' : char.toLowerCase()
    flashIdRef.current++
    setLastKeyFlash({ key: keyName, correct: isCorrect, id: flashIdRef.current })
  }, [])

  // Keyboard input
  useEffect(() => {
    const padHiddenInput = () => {
      const el = hiddenInputRef.current
      if (!el) return
      el.value = HIDDEN_INPUT_PAD
      el.setSelectionRange(HIDDEN_INPUT_PAD.length, HIDDEN_INPUT_PAD.length)
    }

    const blockIme = () => {
      if (panel !== 'none' || !getTelexPrompt(useGameStore.getState().gameState)) return
      imeBlockedRef.current = true
      setPanel('ime')
    }

    const handleInput = (e: Event) => {
      const inputEvent = e as InputEvent
      const data = inputEvent.data
      if (isImeInput(inputEvent)) blockIme()
      if (panel === 'none' && !imeBlockedRef.current) {
        if (inputEvent.inputType === 'deleteContentBackward') {
          handleBackspace()
        } else if (data && data.length === 1) {
          doFlash(data)
          handleKeypress(data)
        }
      }
      padHiddenInput()
    }

    padHiddenInput()

    const handleKeydown = (e: KeyboardEvent) => {
      const target = e.target instanceof Element ? e.target : null
      const input = {
        key: e.key,
        panelOpen: panel !== 'none' || imeBlockedRef.current,
        navOpen,
        isFinished: gameState.isFinished,
        targetInSideNav: target?.closest('.side-nav') != null,
      }
      if (shouldCaptureBackspace(input)) {
        e.preventDefault()
        handleBackspace()
        return
      }
      if (!shouldCaptureSpace(input)) return
      e.preventDefault()
      doFlash(' ')
      handleKeypress(' ')
    }

    const input = hiddenInputRef.current
    input?.addEventListener('input', handleInput)
    input?.addEventListener('compositionstart', blockIme)
    document.addEventListener('keydown', handleKeydown)

    return () => {
      input?.removeEventListener('input', handleInput)
      input?.removeEventListener('compositionstart', blockIme)
      document.removeEventListener('keydown', handleKeydown)
    }
  }, [handleKeypress, handleBackspace, gameState.isFinished, panel, navOpen, doFlash])

  // Auto-focus
  const focusInput = useCallback(() => {
    if (panel !== 'none') return
    hiddenInputRef.current?.focus()
  }, [panel])

  useEffect(() => {
    focusInput()
  }, [focusInput])

  const closeNav = useCallback(() => {
    setNavOpen(false)
    focusInput()
  }, [focusInput])

  useEffect(() => {
    if (
      !isModeAllowed(settings.ageGroup, gameState.gameMode) ||
      isLockedByGoal(gameState.gameMode, settings.lockGamesUntilGoal, goalMet)
    ) {
      gameStore.startGame(
        'classic',
        settings.level,
        settings.wordCount,
        0,
        60,
        selectedWordPackWords,
      )
    }
  }, [settings.ageGroup, gameState.gameMode, settings.lockGamesUntilGoal, goalMet])

  useEffect(() => {
    if (goalCelebratedAt === null) return
    const id = window.setTimeout(() => useDailyGoalStore.getState().dismissCelebration(), 4000)
    return () => window.clearTimeout(id)
  }, [goalCelebratedAt])

  const openSettings = useCallback(() => setPanel('settings'), [])
  const openHistory = useCallback(() => setPanel('history'), [])

  const handleModeChange = useCallback(
    (mode: GameMode) => {
      gameStore.startGame(mode, settings.level, settings.wordCount, 0, 60, selectedWordPackWords)
      setIntroPending(mode === 'lesson')
    },
    [settings.level, settings.wordCount, selectedWordPackWords],
  )

  const handleLevelChange = useCallback(
    (level: Level) => {
      settings.setLevel(level)
      gameStore.changeLevel(level, settings.wordCount, selectedWordPackWords)
    },
    [settings.wordCount, selectedWordPackWords],
  )

  const handleLessonChange = useCallback(
    (index: number) => {
      gameStore.startGame('lesson', settings.level, settings.wordCount, index)
      setIntroPending(true)
    },
    [settings.level, settings.wordCount],
  )

  const handleStartAssignment = useCallback(
    ({ gameMode, level, lessonIndex }: StudentAssignment) => {
      settings.setLevel(level)
      gameStore.startGame(gameMode, level, settings.wordCount, lessonIndex ?? 0)
      setIntroPending(gameMode === 'lesson')
    },
    [settings.wordCount],
  )

  const handleImeDone = useCallback(() => {
    gameStore.startGame('lesson', settings.level, settings.wordCount, gameState.lessonIndex)
    imeBlockedRef.current = false
    setPanel('none')
  }, [settings.level, settings.wordCount, gameState.lessonIndex])

  const handleTimeAttackChange = useCallback(
    (duration: number) => {
      gameStore.startGame(
        'timeAttack',
        settings.level,
        settings.wordCount,
        0,
        duration,
        selectedWordPackWords,
      )
    },
    [settings.level, settings.wordCount, selectedWordPackWords],
  )

  const handlePlayAgain = useCallback(() => {
    playAgain()
    focusInput()
  }, [playAgain, focusInput])

  const handleTryLevel = useCallback(
    (level: string) => {
      settings.setLevel(level as Level)
      gameStore.changeLevel(level as Level, settings.wordCount, selectedWordPackWords)
      focusInput()
    },
    [settings.wordCount, selectedWordPackWords, focusInput],
  )

  const handleWordPackChange = useCallback(
    (packId: string | null, words: string[] | undefined) => {
      setSelectedWordPackId(packId)
      setSelectedWordPackWords(words)
      gameStore.startGame(
        gameState.gameMode,
        settings.level,
        settings.wordCount,
        gameState.lessonIndex,
        gameState.timeAttackDuration,
        words,
      )
    },
    [
      gameState.gameMode,
      settings.level,
      settings.wordCount,
      gameState.lessonIndex,
      gameState.timeAttackDuration,
    ],
  )

  const handlePracticeWeak = useCallback(
    (chars: string[]) => {
      gameStore.startWeakPractice(chars, settings.level, settings.wordCount)
      focusInput()
    },
    [settings.level, settings.wordCount, focusInput],
  )

  const handleKeyClick = useCallback(
    (key: string) => {
      if (key === 'Backspace') handleBackspace()
      else handleKeypress(key)
      focusInput()
    },
    [handleKeypress, handleBackspace, focusInput],
  )

  useEffect(() => {
    useFxStore
      .getState()
      .dispatch({ type: 'suppress', value: showCelebration || panel !== 'none' || navOpen })
  }, [showCelebration, panel, navOpen])

  const lang = settings.lang
  const greetName = session?.user
    ? settings.playerName || session.user.name || session.user.email
    : settings.playerName
  const greetAvatar = session?.user
    ? settings.playerAvatar || session.user.image || '🧒'
    : settings.playerAvatar

  const playing = gameState.startTime !== null && !gameState.isFinished
  const overlayOpen = showCelebration || panel !== 'none' || navOpen
  const fxSuppressed = overlayOpen || gameState.startTime === null || gameState.isFinished

  return (
    <div
      className="ta-screen"
      data-playing={playing ? 'true' : 'false'}
      data-fx-sky={fxSky ?? undefined}
      onClick={(e) => {
        const target = e.target as HTMLElement
        if (
          target.closest('.side-nav') ||
          target.closest('.ui-topbar') ||
          target.closest('.ui-overlay') ||
          target.closest('.guest-banner') ||
          target.tagName === 'SELECT' ||
          target.tagName === 'BUTTON' ||
          target.tagName === 'INPUT'
        )
          return
        focusInput()
      }}
    >
      <SideNav
        open={navOpen}
        onClose={closeNav}
        gameMode={gameState.gameMode}
        lessonIndex={gameState.lessonIndex}
        timeAttackDuration={gameState.timeAttackDuration}
        selectedWordPackId={selectedWordPackId}
        onModeChange={handleModeChange}
        onLevelChange={handleLevelChange}
        onLessonChange={handleLessonChange}
        onTimeAttackChange={handleTimeAttackChange}
        onWordPackChange={handleWordPackChange}
        onOpenSettings={openSettings}
        onOpenHistory={openHistory}
        userId={session?.user?.id ?? null}
        onStartAssignment={handleStartAssignment}
      />

      <FxBackdrop suppressed={fxSuppressed} />

      <div className="ta-head kr-enter" style={enter(0)}>
        <TopBar
          start={
            <button
              type="button"
              className="ui-chip"
              aria-label={t(lang, 'navMenu')}
              title={t(lang, 'navMenu')}
              aria-expanded={navOpen}
              aria-controls="side-nav"
              onClick={() => setNavOpen((o) => !o)}
            >
              <Icon name="menu" />
            </button>
          }
          title={
            <OwlDock
              playing={playing}
              combo={gameState.isFinished ? 0 : gameState.combo}
              suppressed={fxSuppressed}
              keyStamp={gameState.totalKeystrokes}
            />
          }
          subtitle={t(lang, 'subtitle')}
          end={
            <>
              <DailyGoalStatus goalMinutes={settings.dailyGoalMinutes} lang={lang} />
              {greetName && (
                <span
                  className="ui-chip ui-chip--text ta-profile"
                  title={`${t(lang, 'greetHi')}, ${greetName}!`}
                >
                  <span aria-hidden>{greetAvatar}</span>
                  <span className="ta-profile-name">{greetName}</span>
                </span>
              )}
              {session?.user && (
                <Link
                  href="/who"
                  className="ui-chip"
                  aria-label={t(lang, 'whoTitle')}
                  title={t(lang, 'whoTitle')}
                >
                  <span aria-hidden>👨‍👩‍👧</span>
                </Link>
              )}
              {session?.user && (
                <button
                  type="button"
                  className="ui-chip"
                  aria-label={t(lang, 'btnSignOut')}
                  title={t(lang, 'btnSignOut')}
                  onClick={handleSignOut}
                >
                  <Icon name="logout" />
                </button>
              )}
              <button
                type="button"
                className="ui-chip"
                aria-label={t(lang, 'tipRestart')}
                title={t(lang, 'tipRestart')}
                onClick={handlePlayAgain}
              >
                <Icon name="restart" />
              </button>
              <button
                type="button"
                className="ui-chip"
                aria-label={t(lang, 'tipSound')}
                title={t(lang, 'tipSound')}
                aria-pressed={settings.soundEnabled}
                onClick={() => settings.setSoundEnabled(!settings.soundEnabled)}
              >
                <Icon name={settings.soundEnabled ? 'soundOn' : 'soundOff'} />
              </button>
            </>
          }
        />
      </div>

      <main className="main">
        <div className="kr-enter" style={enter(1)}>
          <StatsBar gameState={gameState} />
        </div>
        <div className="kr-enter word-stage" style={enter(2)}>
          <TelexPrompt gameState={gameState} />
          <WordDisplay
            gameState={gameState}
            onCustomText={() => setPanel('customText')}
            pop={fxPop}
            word={fxWord}
            superMode={fxSuper}
            fxSuppressed={fxSuppressed}
            runnerSlot={<TierRunner suppressed={fxSuppressed} />}
            ghostSlot={<GhostMarker wpm={ghostWpm} gameState={gameState} />}
          />
          <ComboLabel suppressed={fxSuppressed} />
        </div>
        <div
          className={`kr-enter kb-stage${settings.fingerGuide ? ' kb-stage--hands' : ''}`}
          style={enter(3)}
        >
          <Keyboard gameState={gameState} onKeyClick={handleKeyClick} lastKeyFlash={lastKeyFlash} />
          <HandGuide gameState={gameState} />
        </div>
        <GuestBanner />
      </main>

      {showCelebration && result && (
        <CelebrationModal
          gameState={gameState}
          result={result}
          onPlayAgain={handlePlayAgain}
          onTryLevel={handleTryLevel}
          onPracticeWeak={handlePracticeWeak}
          ghostWpm={ghostWpm}
          minAccuracy={minAccuracy}
          missStreak={missStreak}
          onChooseLesson={handleLessonChange}
        />
      )}

      {panel === 'settings' && (
        <SettingsPanel
          onClose={() => {
            setPanel('none')
            focusInput()
          }}
          onOpenAchievements={() => setPanel('achievements')}
          onOpenPosture={() => setPanel('posture')}
        />
      )}

      {panel === 'posture' && (
        <div className="ui-overlay">
          <PostureGuideView
            lang={lang}
            onDone={() => {
              settings.setPostureSeen(true)
              setPanel('none')
            }}
          />
        </div>
      )}

      {panel === 'lessonIntro' && (
        <LessonIntro
          lang={lang}
          lessonIndex={gameState.lessonIndex}
          minAccuracy={minAccuracy}
          onStart={() => setPanel('none')}
        />
      )}

      {panel === 'ime' && <ImeNotice lang={lang} onDone={handleImeDone} />}

      {panel === 'break' && breakPlayedMinutes !== null && (
        <div className="ui-overlay">
          <BreakReminderView
            lang={lang}
            minutes={breakPlayedMinutes}
            onDone={() => {
              playedSecondsRef.current = 0
              setBreakPlayedMinutes(null)
              setPanel('none')
            }}
          />
        </div>
      )}

      {panel === 'history' && (
        <HistoryPanel
          onClose={() => {
            setPanel('none')
            focusInput()
          }}
        />
      )}

      {panel === 'achievements' && (
        <AchievementGrid
          onClose={() => {
            setPanel('settings')
          }}
        />
      )}

      {panel === 'customText' && (
        <CustomTextModal
          onStart={(text) => {
            gameStore.startCustomGame(text, settings.level)
            setPanel('none')
            focusInput()
          }}
          onClose={() => {
            setPanel('none')
            focusInput()
          }}
        />
      )}

      <input
        ref={hiddenInputRef}
        type="text"
        className="hidden-input"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
      />

      <ComboAnnouncer />
      <SyncIndicator status={syncStatus} />
      <TierConfetti suppressed={fxSuppressed} />
    </div>
  )
}
