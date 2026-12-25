import { prisma } from '@typing-adventure/db'
import type { SessionUser } from './auth'
import { householdIdOf } from './child-auth'

export async function canViewFullProfile(
  viewer: SessionUser | null,
  targetId: string,
): Promise<boolean> {
  if (!viewer) return false
  if (viewer.id === targetId) return true

  const target = await prisma.user.findUnique({
    where: { id: targetId },
    select: { id: true, parentId: true },
  })
  if (!target) return false
  if (householdIdOf(viewer) === (target.parentId ?? target.id)) return true

  const friendship = await prisma.friendship.findFirst({
    where: {
      status: 'ACCEPTED',
      OR: [
        { initiatorId: viewer.id, receiverId: targetId },
        { initiatorId: targetId, receiverId: viewer.id },
      ],
    },
    select: { id: true },
  })
  return friendship !== null
}
