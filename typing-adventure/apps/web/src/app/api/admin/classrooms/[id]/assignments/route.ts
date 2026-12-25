import { prisma } from '@typing-adventure/db'
import { requireAdmin } from '@/lib/admin-guard'
import { ok, err } from '@/lib/api-response'
import { assignmentSchema } from '@/lib/assignment-schema'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireAdmin()
  if (error) return error

  const { id } = await params

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return err('Invalid JSON')
  }

  const parsed = assignmentSchema.safeParse(body)
  if (!parsed.success) return err(parsed.error.errors[0].message)
  const { title, gameMode, level, lessonIndex, deadline } = parsed.data

  try {
    const classroom = await prisma.classroom.findFirst({
      where: { id, teacherId: user!.id },
    })
    if (!classroom) return err('Classroom not found', 404)

    const assignment = await prisma.assignment.create({
      data: {
        classroomId: id,
        createdById: user!.id,
        title,
        gameMode,
        level,
        lessonIndex,
        deadline: deadline ? new Date(deadline) : undefined,
      },
    })

    return ok({
      id: assignment.id,
      title: assignment.title,
      gameMode: assignment.gameMode,
      level: assignment.level,
      lessonIndex: assignment.lessonIndex,
      deadline: assignment.deadline,
    })
  } catch {
    return err('Failed to create assignment', 500)
  }
}
