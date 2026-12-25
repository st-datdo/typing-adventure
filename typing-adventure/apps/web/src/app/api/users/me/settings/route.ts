import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma, Prisma } from '@typing-adventure/db'
import { getSessionUser } from '@/lib/auth'
import { ok, err, unauthorized } from '@/lib/api-response'
import { EFFECTS_LEVELS } from '@/lib/fx/levels'
import {
  DAILY_GOAL_MAX,
  DAILY_GOAL_MIN,
  DAILY_GOAL_STEP,
  ERROR_MODES,
} from '@typing-adventure/game-engine'

const settingsSchema = z
  .object({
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
  })
  .passthrough()

export async function PUT(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  try {
    const body = await req.json()
    const parsed = settingsSchema.safeParse(body)
    if (!parsed.success) {
      return err(parsed.error.errors[0].message)
    }

    const current = await prisma.user.findUnique({
      where: { id: user.id },
      select: { settings: true },
    })

    const merged = { ...((current?.settings as Record<string, unknown>) ?? {}), ...parsed.data }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { settings: merged as Prisma.InputJsonObject },
      select: { settings: true },
    })

    return ok(updated.settings)
  } catch {
    return err('Failed to update settings', 500)
  }
}
