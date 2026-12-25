import { prisma } from '@typing-adventure/db'
import { resolveMinAccuracy } from '@typing-adventure/game-engine'
import { getSessionUser } from '@/lib/auth'
import { ok, err, unauthorized } from '@/lib/api-response'

export async function GET() {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  try {
    const classrooms = await prisma.classroom.findMany({
      where: { members: { some: { userId: user.id } } },
      select: { minAccuracy: true },
    })
    return ok({ minAccuracy: resolveMinAccuracy(classrooms.map((c) => c.minAccuracy)) })
  } catch {
    return err('Failed to fetch accuracy goal', 500)
  }
}
