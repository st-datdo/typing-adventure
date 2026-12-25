import { z } from 'zod'
import {
  BREAK_MINUTE_OPTIONS,
  DAILY_GOAL_MAX,
  DAILY_GOAL_MIN,
  DAILY_GOAL_STEP,
  ERROR_MODES,
  GHOST_SOURCES,
  type GhostSource,
} from '@typing-adventure/game-engine'
import { EFFECTS_LEVELS } from '@/lib/fx/levels'

export const userSettingsSchema = z.object({
  theme: z.enum(['dark', 'light', 'colorful']).optional(),
  keyboardCase: z.enum(['lower', 'upper']).optional(),
  level: z.enum(['easy', 'medium', 'hard']).optional(),
  soundMode: z.enum(['default', 'character', 'word']).optional(),
  soundEnabled: z.boolean().optional(),
  speechRate: z.enum(['slow', 'normal', 'fast']).optional(),
  wordCount: z.number().int().min(3).max(50).optional(),
  fingerGuide: z.boolean().optional(),
  lang: z.enum(['vi', 'en']).optional(),
  ageGroup: z.enum(['little', 'kid', 'big']).nullable().optional(),
  effectsLevel: z.enum(EFFECTS_LEVELS).optional(),
  dailyGoalMinutes: z
    .number()
    .int()
    .min(DAILY_GOAL_MIN)
    .max(DAILY_GOAL_MAX)
    .multipleOf(DAILY_GOAL_STEP)
    .optional(),
  lockGamesUntilGoal: z.boolean().optional(),
  errorMode: z.enum(ERROR_MODES).optional(),
  readableFont: z.boolean().optional(),
  highContrast: z.boolean().optional(),
  readGuide: z.boolean().optional(),
  breakMinutes: z
    .number()
    .refine((v) => BREAK_MINUTE_OPTIONS.includes(v))
    .optional(),
  postureSeen: z.boolean().optional(),
  ghostSource: z.enum(GHOST_SOURCES as [GhostSource, ...GhostSource[]]).optional(),
  hideFromLeaderboard: z.boolean().optional(),
})

export const SERVER_ONLY_SETTING_KEYS = ['hideFromLeaderboard'] as const

export function pickKnownSettings(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value).filter(([key]) => Object.hasOwn(userSettingsSchema.shape, key)),
  )
}
