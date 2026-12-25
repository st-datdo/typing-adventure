import { z } from 'zod'
import { prisma } from '@typing-adventure/db'
import { getSessionUser } from '@/lib/auth'
import { err, ok, tooManyRequests, unauthorized } from '@/lib/api-response'
import { createRateLimiter } from '@/lib/rate-limit'

const INVITE_NOT_FOUND = 'invite_not_found'

const joinLimiter = createRateLimiter({ limit: 30, windowMs: 10 * 60 * 1000 })

const codeSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, INVITE_NOT_FOUND)
const joinSchema = z.object({ userId: z.string().min(1).max(64) })

interface Context {
  params: Promise<{ code: string }>
}

async function openInvite({ params }: Context) {
  const sessionUser = await getSessionUser()
  if (!sessionUser) return { error: unauthorized() }

  const rl = joinLimiter.check(sessionUser.id)
  if (!rl.allowed) return { error: tooManyRequests(rl.retryAfterMs) }

  const parsed = codeSchema.safeParse((await params).code)
  if (!parsed.success) return { error: err(parsed.error.errors[0].message) }

  return { sessionUser, code: parsed.data }
}

const findClassroom = (inviteCode: string) =>
  prisma.classroom.findUnique({ where: { inviteCode }, select: { id: true, name: true } })

export async function GET(_request: Request, context: Context) {
  const invite = await openInvite(context)
  if (invite.error) return invite.error
  const { sessionUser, code } = invite

  try {
    const classroom = await findClassroom(code)
    if (!classroom) return err(INVITE_NOT_FOUND, 404)

    const users = await prisma.user.findMany({
      where: sessionUser.parentId
        ? { id: sessionUser.id }
        : { OR: [{ id: sessionUser.id }, { parentId: sessionUser.id }] },
      select: {
        id: true,
        name: true,
        avatar: true,
        classroomMembers: { where: { classroomId: classroom.id }, select: { id: true } },
      },
      orderBy: { createdAt: 'asc' },
    })
    const self = users.find((user) => user.id === sessionUser.id)
    if (!self) return unauthorized()

    const profiles = [self, ...users.filter((user) => user !== self)].map((user) => ({
      id: user.id,
      name: user.name,
      avatar: user.avatar,
      joined: user.classroomMembers.length > 0,
    }))
    return ok({ name: classroom.name, profiles })
  } catch {
    return err('Failed to load invite', 500)
  }
}

export async function POST(request: Request, context: Context) {
  const invite = await openInvite(context)
  if (invite.error) return invite.error
  const { sessionUser, code } = invite

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return err('Invalid JSON')
  }
  const parsed = joinSchema.safeParse(body)
  if (!parsed.success) return err(parsed.error.errors[0].message)

  try {
    const classroom = await findClassroom(code)
    if (!classroom) return err(INVITE_NOT_FOUND, 404)

    const student = await prisma.user.findUnique({
      where: { id: parsed.data.userId },
      select: { id: true, parentId: true },
    })
    const allowed =
      student &&
      (student.id === sessionUser.id ||
        (!sessionUser.parentId && student.parentId === sessionUser.id))
    if (!allowed) return err('profile_not_allowed', 403)

    const { count } = await prisma.classroomMember.createMany({
      data: [{ classroomId: classroom.id, userId: student.id }],
      skipDuplicates: true,
    })
    return ok({ joined: true, alreadyMember: count === 0 })
  } catch {
    return err('Failed to join classroom', 500)
  }
}
