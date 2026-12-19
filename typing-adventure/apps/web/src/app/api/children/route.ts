import { NextRequest } from 'next/server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { prisma } from '@typing-adventure/db'
import { getSessionUser } from '@/lib/auth'
import { householdIdOf } from '@/lib/child-auth'
import { MAX_CHILDREN, isChildAvatar, isValidPin } from '@/lib/child-profile'
import { ok, err, unauthorized } from '@/lib/api-response'

const PIN_HASH_ROUNDS = 10

const createChildSchema = z.object({
  name: z.string().trim().min(1).max(30),
  avatar: z.string().refine(isChildAvatar, 'Invalid avatar'),
  pin: z.string().refine(isValidPin, 'Invalid PIN'),
})

export async function GET() {
  const sessionUser = await getSessionUser()
  if (!sessionUser) return unauthorized()

  try {
    const children = await prisma.user.findMany({
      where: { parentId: householdIdOf(sessionUser) },
      select: { id: true, name: true, avatar: true },
      orderBy: { createdAt: 'asc' },
    })
    return ok(children, { total: children.length, page: 1, limit: MAX_CHILDREN })
  } catch {
    return err('Failed to fetch children', 500)
  }
}

export async function POST(req: NextRequest) {
  const sessionUser = await getSessionUser()
  if (!sessionUser) return unauthorized()
  if (sessionUser.parentId) return err('Only a parent account can add children', 403)

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return err('Invalid JSON body')
  }
  const parsed = createChildSchema.safeParse(body)
  if (!parsed.success) return err(parsed.error.errors[0].message)

  try {
    const total = await prisma.user.count({ where: { parentId: sessionUser.id } })
    if (total >= MAX_CHILDREN) return err('Too many child profiles', 409)

    const pinHash = await bcrypt.hash(parsed.data.pin, PIN_HASH_ROUNDS)
    const child = await prisma.user.create({
      data: {
        name: parsed.data.name,
        avatar: parsed.data.avatar,
        parentId: sessionUser.id,
        pinHash,
        records: { create: {} },
      },
      select: { id: true, name: true, avatar: true },
    })
    return ok(child)
  } catch {
    return err('Failed to create child profile', 500)
  }
}
