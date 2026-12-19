'use client'

import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type {
  KeyboardCase,
  Level,
  SoundMode,
  SpeechRate,
  Theme,
  Lang,
  AgeGroup,
  GhostSource,
  ErrorMode,
} from '@typing-adventure/game-engine'
import { DEFAULT_BREAK_MINUTES, normalizeBreakMinutes } from '@typing-adventure/game-engine'
import {
  DAILY_GOAL_DEFAULT,
  ERROR_MODES,
  GHOST_SOURCES,
  clampDailyGoal,
} from '@typing-adventure/game-engine'
import { updateProfile, updateSettings } from '@/lib/api/users'
import { parseEffectsLevel, type EffectsLevel } from '@/lib/fx/levels'

interface SettingsState {
  _hydrated: boolean
  _isLoggedIn: boolean
  keyboardCase: KeyboardCase
  level: Level
  soundMode: SoundMode
  soundEnabled: boolean
  speechRate: SpeechRate
  wordCount: number
  fingerGuide: boolean
  theme: Theme
  lang: Lang
  ageGroup: AgeGroup | null
  playerName: string
  playerAvatar: string
  effectsLevel: EffectsLevel
  breakMinutes: number
  postureSeen: boolean
  dailyGoalMinutes: number
  lockGamesUntilGoal: boolean
  ghostSource: GhostSource
  errorMode: ErrorMode
}

interface SettingsActions {
  setIsLoggedIn: (value: boolean) => void
  setKeyboardCase: (value: KeyboardCase) => void
  setLevel: (value: Level) => void
  setSoundMode: (value: SoundMode) => void
  setSoundEnabled: (value: boolean) => void
  setSpeechRate: (value: SpeechRate) => void
  setWordCount: (value: number) => void
  setFingerGuide: (value: boolean) => void
  setTheme: (value: Theme) => void
  setLang: (value: Lang) => void
  setAgeGroup: (value: AgeGroup | null) => void
  setPlayerName: (value: string) => void
  setPlayerAvatar: (value: string) => void
  setEffectsLevel: (value: EffectsLevel) => void
  setBreakMinutes: (value: number) => void
  setPostureSeen: (value: boolean) => void
  setDailyGoalMinutes: (value: number) => void
  setLockGamesUntilGoal: (value: boolean) => void
  setGhostSource: (value: GhostSource) => void
  setErrorMode: (value: ErrorMode) => void
  loadFromServer: (profile: {
    name?: string | null
    avatar?: string
    settings?: Record<string, unknown> | null
  }) => void
  clearAll: () => void
}

export type SettingsStore = SettingsState & SettingsActions

const DEFAULTS: Omit<SettingsState, '_isLoggedIn'> = {
  _hydrated: false,
  keyboardCase: 'lower',
  level: 'easy',
  soundMode: 'default',
  soundEnabled: true,
  speechRate: 'normal',
  wordCount: 10,
  fingerGuide: true,
  theme: 'light',
  lang: 'vi',
  ageGroup: null,
  playerName: '',
  playerAvatar: '🧒',
  effectsLevel: 'lots',
  breakMinutes: DEFAULT_BREAK_MINUTES,
  postureSeen: false,
  dailyGoalMinutes: DAILY_GOAL_DEFAULT,
  lockGamesUntilGoal: false,
  ghostSource: 'off',
  errorMode: 'block',
}

// Debounced DB sync for settings
let settingsSyncTimer: ReturnType<typeof setTimeout> | undefined
function syncSettingsToDB(data: Record<string, unknown>) {
  clearTimeout(settingsSyncTimer)
  settingsSyncTimer = setTimeout(() => {
    updateSettings(data)?.catch?.(() => {})
  }, 300)
}

function syncProfileToDB(data: { name?: string; avatar?: string }) {
  updateProfile(data)
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set, get) => ({
      ...DEFAULTS,
      _isLoggedIn: false,

      setIsLoggedIn: (value) => set({ _isLoggedIn: value }),

      setKeyboardCase: (value) => {
        set({ keyboardCase: value })
        if (get()._isLoggedIn) syncSettingsToDB({ keyboardCase: value })
      },
      setLevel: (value) => {
        set({ level: value })
        if (get()._isLoggedIn) syncSettingsToDB({ level: value })
      },
      setSoundMode: (value) => {
        set({ soundMode: value })
        if (get()._isLoggedIn) syncSettingsToDB({ soundMode: value })
      },
      setSoundEnabled: (value) => {
        set({ soundEnabled: value })
        if (get()._isLoggedIn) syncSettingsToDB({ soundEnabled: value })
      },
      setSpeechRate: (value) => {
        set({ speechRate: value })
        if (get()._isLoggedIn) syncSettingsToDB({ speechRate: value })
      },
      setWordCount: (value) => {
        set({ wordCount: value })
        if (get()._isLoggedIn) syncSettingsToDB({ wordCount: value })
      },
      setFingerGuide: (value) => {
        set({ fingerGuide: value })
        if (get()._isLoggedIn) syncSettingsToDB({ fingerGuide: value })
      },
      setTheme: (value) => {
        set({ theme: value })
        if (get()._isLoggedIn) syncSettingsToDB({ theme: value })
      },
      setLang: (value) => {
        set({ lang: value })
        if (get()._isLoggedIn) syncSettingsToDB({ lang: value })
      },
      setAgeGroup: (value) => {
        set({ ageGroup: value })
        if (get()._isLoggedIn) updateSettings({ ageGroup: value })
      },
      setPlayerName: (value) => {
        set({ playerName: value })
        if (get()._isLoggedIn) syncProfileToDB({ name: value })
      },
      setPlayerAvatar: (value) => {
        set({ playerAvatar: value })
        if (get()._isLoggedIn) syncProfileToDB({ avatar: value })
      },

      setEffectsLevel: (value) => {
        set({ effectsLevel: value })
        if (get()._isLoggedIn) syncSettingsToDB({ effectsLevel: value })
      },

      setBreakMinutes: (value) => {
        const breakMinutes = normalizeBreakMinutes(value)
        set({ breakMinutes })
        if (get()._isLoggedIn) syncSettingsToDB({ breakMinutes })
      },

      setPostureSeen: (value) => {
        set({ postureSeen: value })
        if (get()._isLoggedIn) syncSettingsToDB({ postureSeen: value })
      },

      setDailyGoalMinutes: (value) => {
        const dailyGoalMinutes = clampDailyGoal(value)
        set({ dailyGoalMinutes })
        if (get()._isLoggedIn) syncSettingsToDB({ dailyGoalMinutes })
      },

      setLockGamesUntilGoal: (value) => {
        set({ lockGamesUntilGoal: value })
        if (get()._isLoggedIn) syncSettingsToDB({ lockGamesUntilGoal: value })
      },

      setGhostSource: (value) => {
        set({ ghostSource: value })
        if (get()._isLoggedIn) syncSettingsToDB({ ghostSource: value })
      },

      setErrorMode: (value) => {
        set({ errorMode: value })
        if (get()._isLoggedIn) syncSettingsToDB({ errorMode: value })
      },

      loadFromServer: (profile) => {
        const s = (profile.settings ?? {}) as Record<string, unknown>
        const effectsLevel = parseEffectsLevel(s.effectsLevel)
        const ghostSource = GHOST_SOURCES.find((g) => g === s.ghostSource)
        const errorMode = ERROR_MODES.find((m) => m === s.errorMode)
        set({
          playerName: profile.name ?? '',
          playerAvatar: profile.avatar ?? '🧒',
          ...(s.theme != null && { theme: s.theme as Theme }),
          ...(s.keyboardCase != null && { keyboardCase: s.keyboardCase as KeyboardCase }),
          ...(s.level != null && { level: s.level as Level }),
          ...(s.soundMode != null && { soundMode: s.soundMode as SoundMode }),
          ...(s.soundEnabled != null && { soundEnabled: s.soundEnabled as boolean }),
          ...(s.speechRate != null && { speechRate: s.speechRate as SpeechRate }),
          ...(s.wordCount != null && { wordCount: s.wordCount as number }),
          ...(s.fingerGuide != null && { fingerGuide: s.fingerGuide as boolean }),
          ...(s.lang != null && { lang: s.lang as Lang }),
          ...(s.ageGroup != null && { ageGroup: s.ageGroup as AgeGroup }),
          ...(effectsLevel && { effectsLevel }),
          ...(s.breakMinutes !== undefined && {
            breakMinutes: normalizeBreakMinutes(s.breakMinutes),
          }),
          ...(s.postureSeen === true && { postureSeen: true }),
          ...(s.dailyGoalMinutes != null && {
            dailyGoalMinutes: clampDailyGoal(s.dailyGoalMinutes),
          }),
          ...(typeof s.lockGamesUntilGoal === 'boolean' && {
            lockGamesUntilGoal: s.lockGamesUntilGoal,
          }),
          ...(ghostSource && { ghostSource }),
          ...(errorMode && { errorMode }),
        })
      },

      clearAll: () => {
        set({ ...DEFAULTS, _hydrated: true, _isLoggedIn: false })
      },
    }),
    {
      name: 'typingAdventure_settings',
      version: 1,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<SettingsState>
        if (version < 1) return { ...state, theme: 'light' as Theme }
        return state
      },
      storage: createJSONStorage(() => localStorage),
      merge: (persisted, current) => {
        if (!persisted || typeof persisted !== 'object') return current
        const saved = persisted as Partial<SettingsState>
        return {
          ...current,
          ...saved,
          postureSeen: saved.postureSeen ?? true,
        }
      },
      partialize: (state) => {
        // Don't persist internal flags
        const { _hydrated, _isLoggedIn, ...rest } = state
        return rest
      },
      onRehydrateStorage: () => {
        return (state) => {
          if (state) {
            state._hydrated = true
          }
        }
      },
    },
  ),
)
