'use client'

import { memo, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useGameStore } from '@/stores/game-store'
import { useSettingsStore } from '@/stores/settings-store'
import { t } from '@typing-adventure/i18n'
import type { TranslationKey } from '@typing-adventure/i18n'
import {
  getLessonGroups,
  AGE_PROFILES,
  isDailyGoalMet,
  isLockedByGoal,
  isModeAllowed,
  canTakeTypingTest,
} from '@typing-adventure/game-engine'
import { useDailyGoalStore } from '@/stores/daily-goal-store'
import { localToday } from '@/lib/little/today'
import type { GameMode, Level, SoundMode, Lang } from '@typing-adventure/game-engine'
import { getAssignments, type StudentAssignment } from '@/lib/api/assignments'
import { useWordPackMenu } from '@/hooks/useWordPackMenu'
import { ChoiceCards } from '@/components/ui/ChoiceCards'
import type { IconName } from '@/components/ui/icons/icons'
import { Icon } from '@/components/ui/icons/Icon'
import { OwlMascot } from '@/components/mascot/OwlMascot'
import { plainLabel } from '@/lib/kr/plain-label'
import { lessonGoal, lessonGroupLabel, lessonLabel } from '@/lib/lesson-label'
import { AssignmentField } from './AssignmentField'
import { WordPackField } from './WordPackField'

const MODE_OPTIONS: { value: GameMode; label: TranslationKey; icon: IconName }[] = [
  { value: 'classic', label: 'modeClassic', icon: 'keyCap' },
  { value: 'lesson', label: 'modeLesson', icon: 'book' },
  { value: 'timeAttack', label: 'modeTimeAttack', icon: 'stopwatch' },
  { value: 'challenge', label: 'modeChallenge', icon: 'shield' },
]

const LESSON_ICONS: IconName[] = ['home', 'arrowUp', 'arrowDown', 'arrowsUpDown', 'rainbow']

const LEVEL_OPTIONS: { value: Level; label: TranslationKey; icon: IconName }[] = [
  { value: 'easy', label: 'lvEasy', icon: 'hillSmall' },
  { value: 'medium', label: 'lvMedium', icon: 'hillDouble' },
  { value: 'hard', label: 'lvHard', icon: 'mountainFlag' },
]

interface SideNavProps {
  open: boolean
  onClose: () => void
  gameMode: GameMode
  lessonIndex: number
  timeAttackDuration: number
  selectedWordPackId: string | null
  onModeChange: (mode: GameMode) => void
  onLevelChange: (level: Level) => void
  onLessonChange: (index: number) => void
  onTimeAttackChange: (duration: number) => void
  onWordPackChange: (packId: string | null, words: string[] | undefined) => void
  onOpenSettings: () => void
  onOpenHistory: () => void
  userId?: string | null
  onStartAssignment?: (assignment: StudentAssignment) => void
}

interface LoadedAssignments {
  userId: string
  items: StudentAssignment[]
  failed: boolean
}

export const SideNav = memo(function SideNav({
  open,
  onClose,
  gameMode,
  lessonIndex,
  timeAttackDuration,
  selectedWordPackId,
  onModeChange,
  onLevelChange,
  onLessonChange,
  onTimeAttackChange,
  onWordPackChange,
  onOpenSettings,
  onOpenHistory,
  userId = null,
  onStartAssignment,
}: SideNavProps) {
  const settings = useSettingsStore()
  const lang = settings.lang
  const isPracticeText = useGameStore((s) => s.source.kind !== 'normal')
  const showSocial = settings.ageGroup === null || AGE_PROFILES[settings.ageGroup].social
  const goalMet = useDailyGoalStore((s) => isDailyGoalMet(s.progress, localToday()))
  const modeOptions = MODE_OPTIONS.filter((m) => isModeAllowed(settings.ageGroup, m.value))
  const openModes = modeOptions.filter(
    (m) => !isLockedByGoal(m.value, settings.lockGamesUntilGoal, goalMet),
  )
  const someModesLocked = openModes.length < modeOptions.length
  const { wordPacks, pendingPackId, loadFailed, selectPack } = useWordPackMenu({
    open,
    selectedWordPackId,
    onWordPackChange,
  })
  const [loaded, setLoaded] = useState<LoadedAssignments | null>(null)
  const assigned = loaded?.userId === userId ? loaded : null
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open || !userId) return
    let active = true
    void getAssignments().then((res) => {
      if (!active) return
      setLoaded((prev) =>
        res.success && res.data
          ? { userId, items: res.data, failed: false }
          : { userId, items: prev?.userId === userId ? prev.items : [], failed: true },
      )
    })
    return () => {
      active = false
    }
  }, [open, userId])

  const startAssignment = (assignment: StudentAssignment) => {
    void selectPack('default')
    onStartAssignment?.(assignment)
    onClose()
  }

  useEffect(() => {
    if (open) closeRef.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  return (
    <>
      {open && <div className="sidenav-backdrop" onClick={onClose} />}

      <nav
        id="side-nav"
        className={`side-nav ${open ? 'side-nav--open' : ''}`}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="side-nav-head">
          <span className="side-nav-title">
            <OwlMascot size="sm" still /> {t(lang, 'navMenu')}
          </span>
          <button
            ref={closeRef}
            type="button"
            className="ui-chip"
            aria-label={t(lang, 'navClose')}
            title={t(lang, 'navClose')}
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="side-nav-field">
          <label className="ui-label" htmlFor="nav-lang">
            {t(lang, 'langLabel')}
          </label>
          <select
            id="nav-lang"
            className="ui-select"
            value={lang}
            onChange={(e) => settings.setLang(e.target.value as Lang)}
          >
            <option value="vi">🇻🇳 Tiếng Việt</option>
            <option value="en">🇬🇧 English</option>
          </select>
        </div>

        {assigned && (
          <AssignmentField
            assignments={assigned.items}
            loadFailed={assigned.failed}
            ageGroup={settings.ageGroup}
            lockGamesUntilGoal={settings.lockGamesUntilGoal}
            goalMet={goalMet}
            lang={lang}
            now={new Date()}
            onStart={startAssignment}
          />
        )}

        <div className="side-nav-field">
          <span className="ui-label" id="nav-mode-label">
            {t(lang, 'lblGameMode')}
          </span>
          <ChoiceCards
            labelId="nav-mode-label"
            value={gameMode}
            onChange={(m) => {
              if (m !== gameMode || isPracticeText) onModeChange(m)
            }}
            options={openModes.map((m) => ({
              value: m.value,
              label: plainLabel(t(lang, m.label)),
              icon: m.icon,
            }))}
          />
          {someModesLocked && <div className="ta-hint">{t(lang, 'goalLockedHint')}</div>}
        </div>

        {gameMode === 'lesson' && (
          <div className="side-nav-field">
            <span className="ui-label" id="nav-lesson-label">
              {t(lang, 'lblLessonPick')}
            </span>
            <ChoiceCards
              labelId="nav-lesson-label"
              columns={1}
              value={lessonIndex}
              onChange={(i) => {
                if (i !== lessonIndex) onLessonChange(i)
              }}
              options={getLessonGroups().flatMap((group) =>
                group.lessons.map(({ index, lesson }) => ({
                  value: index,
                  label: lessonLabel(lesson, lang),
                  icon: LESSON_ICONS[index] ?? 'book',
                  hint: lessonGoal(lesson, lang),
                  group: lessonGroupLabel(group.id, lang),
                })),
              )}
            />
          </div>
        )}

        {gameMode === 'timeAttack' && (
          <div className="side-nav-field">
            <label className="ui-label" htmlFor="nav-duration">
              {t(lang, 'lblDuration')}
            </label>
            <select
              id="nav-duration"
              className="ui-select"
              value={timeAttackDuration}
              onChange={(e) => onTimeAttackChange(parseInt(e.target.value))}
            >
              <option value="30">🐇 30s</option>
              <option value="60">🦊 60s</option>
              <option value="120">🐢 120s</option>
            </select>
          </div>
        )}

        <div className="side-nav-field">
          <span className="ui-label" id="nav-level-label">
            {t(lang, 'lblLevelPick')}
          </span>
          <ChoiceCards
            labelId="nav-level-label"
            value={settings.level}
            onChange={(lv) => {
              if (lv !== settings.level) onLevelChange(lv)
            }}
            options={LEVEL_OPTIONS.map((lv) => ({
              value: lv.value,
              label: plainLabel(t(lang, lv.label)),
              icon: lv.icon,
            }))}
          />
        </div>

        <WordPackField
          gameMode={gameMode}
          wordPacks={wordPacks}
          selectedWordPackId={selectedWordPackId}
          pendingPackId={pendingPackId}
          loadFailed={loadFailed}
          lang={lang}
          onSelect={selectPack}
        />

        <div className="side-nav-field">
          <label className="ui-label" htmlFor="nav-sound">
            {t(lang, 'lblSoundMode')}
          </label>
          <select
            id="nav-sound"
            className="ui-select"
            value={settings.soundMode}
            onChange={(e) => settings.setSoundMode(e.target.value as SoundMode)}
          >
            <option value="default">{t(lang, 'smDefault')}</option>
            <option value="character">{t(lang, 'smChar')}</option>
            <option value="word">{t(lang, 'smWord')}</option>
          </select>
        </div>

        <div className="side-nav-actions">
          <button
            type="button"
            className="ui-btn ui-btn--sm ui-btn--block"
            title={t(lang, 'tipSettings')}
            onClick={() => {
              onOpenSettings()
              onClose()
            }}
          >
            {t(lang, 'btnSettings')}
          </button>
          <button
            type="button"
            className="ui-btn ui-btn--sm ui-btn--block"
            title={t(lang, 'tipHistory')}
            onClick={() => {
              onOpenHistory()
              onClose()
            }}
          >
            {t(lang, 'btnHistory')}
          </button>
        </div>

        <div className="side-nav-section">{t(lang, 'navMore')}</div>
        <div className="side-nav-actions">
          <Link
            href="/games"
            className="ui-btn ui-btn--sm ui-btn--block ui-btn--sun"
            onClick={onClose}
          >
            {t(lang, 'navGames')}
          </Link>
          {canTakeTypingTest(settings.ageGroup) && (
            <Link href="/typing-test" className="ui-btn ui-btn--sm ui-btn--block" onClick={onClose}>
              {t(lang, 'ttNav')}
            </Link>
          )}
          <Link
            href="/adventure"
            className="ui-btn ui-btn--sm ui-btn--block ui-btn--sun"
            onClick={onClose}
          >
            {t(lang, 'navAdventure')}
          </Link>
          {showSocial && (
            <>
              <Link href="/daily" className="ui-btn ui-btn--sm ui-btn--block" onClick={onClose}>
                {t(lang, 'dcNav')}
              </Link>
              <Link
                href="/leaderboard"
                className="ui-btn ui-btn--sm ui-btn--block"
                onClick={onClose}
              >
                {t(lang, 'navLeaderboard')}
              </Link>
              <Link href="/friends" className="ui-btn ui-btn--sm ui-btn--block" onClick={onClose}>
                {t(lang, 'navFriends')}
              </Link>
              <Link href="/lobby" className="ui-btn ui-btn--sm ui-btn--block" onClick={onClose}>
                {t(lang, 'navMultiplayer')}
              </Link>
            </>
          )}
        </div>
      </nav>
    </>
  )
})
