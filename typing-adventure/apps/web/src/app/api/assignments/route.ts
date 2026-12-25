import { prisma } from '@typing-adventure/db'
import { ASSIGNMENT_MODES } from '@typing-adventure/game-engine'
import { z } from 'zod'
import { getSessionUser } from '@/lib/auth'
import { ok, err, unauthorized } from '@/lib/api-response'

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export async function GET(request: Request) {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
  if (!parsed.success) return err(parsed.error.errors[0].message)
  const { page, limit } = parsed.data

  const where = {
    classroom: { members: { some: { userId: user.id } } },
    gameMode: { in: [...ASSIGNMENT_MODES] },
  }

  try {
    const [assignments, total] = await Promise.all([
      prisma.assignment.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          title: true,
          gameMode: true,
          level: true,
          lessonIndex: true,
          deadline: true,
          createdAt: true,
          classroom: { select: { name: true } },
        },
      }),
      prisma.assignment.count({ where }),
    ])
    return ok(
      assignments.map((a) => ({
        id: a.id,
        title: a.title,
        gameMode: a.gameMode,
        level: a.level,
        lessonIndex: a.lessonIndex,
        deadline: a.deadline,
        createdAt: a.createdAt,
        classroomName: a.classroom.name,
      })),
      { total, page, limit },
    )
  } catch {
    return err('Failed to fetch assignments', 500)
  }
}
