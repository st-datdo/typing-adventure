import { prisma } from '@typing-adventure/db'

export interface ReportStudent {
  id: string
  name: string | null
  avatar: string
}

export async function findReportStudent(
  viewer: { id: string },
  studentId: string,
): Promise<ReportStudent | null> {
  const found = await prisma.user.findUnique({
    where: { id: studentId },
    select: { id: true, name: true, avatar: true, parentId: true },
  })
  if (!found) return null

  const { parentId, ...student } = found
  if (student.id === viewer.id || parentId === viewer.id) return student

  const membership = await prisma.classroomMember.findFirst({
    where: {
      userId: studentId,
      classroom: { teacherId: viewer.id, teacher: { role: 'ADMIN' } },
    },
    select: { id: true },
  })
  return membership ? student : null
}
