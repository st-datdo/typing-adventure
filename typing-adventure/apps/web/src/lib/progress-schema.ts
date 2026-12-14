import { z } from 'zod'
import { PET_KINDS } from '@typing-adventure/game-engine'

const count = z.number().int().min(0).max(1_000_000)
const day = z.string().max(10)
const gameMap = z.object({
  balloon: count.optional(),
  picture: count.optional(),
  meteor: count.optional(),
  dictation: count.optional(),
})

export const childProgressSchema = z.object({
  little: z.object({
    progress: z.record(z.string().regex(/^[a-z]$/), z.object({ seen: count, firstTry: count })),
    stickers: z.array(z.string().min(1).max(16)).max(2000),
    daily: z.object({ date: day, sessions: count, bonus: count }),
    dailyLimit: z.number().int().min(0).max(100),
    pet: z.object({
      kind: z.enum(PET_KINDS as [string, ...string[]]).nullable(),
      days: count,
      lastDay: day,
    }),
  }),
  games: z.object({ best: gameMap, plays: gameMap }),
  campaign: z.record(z.string().max(32), z.number().int().min(0).max(3)).optional(),
  updatedAt: z.number().min(0),
})

export const putSchema = z.object({
  data: childProgressSchema,
  replace: z.boolean().optional(),
})
