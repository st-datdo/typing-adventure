import { ASSIGNMENT_MODES, isLessonIndex } from '@typing-adventure/game-engine'
import { z } from 'zod'

export const assignmentSchema = z
  .object({
    title: z.string().min(1).max(200),
    gameMode: z.enum(ASSIGNMENT_MODES),
    level: z.enum(['easy', 'medium', 'hard']),
    lessonIndex: z.number().nullish(),
    deadline: z
      .string()
      .refine((val) => !val || !isNaN(Date.parse(val)), { message: 'Invalid date format' })
      .optional(),
  })
  .superRefine(({ gameMode, lessonIndex }, ctx) => {
    if (gameMode === 'lesson' && !isLessonIndex(lessonIndex ?? -1)) {
      ctx.addIssue({ code: 'custom', path: ['lessonIndex'], message: 'Invalid lesson' })
    }
  })
  .transform((data) => ({
    ...data,
    lessonIndex: data.gameMode === 'lesson' ? (data.lessonIndex ?? null) : null,
  }))
