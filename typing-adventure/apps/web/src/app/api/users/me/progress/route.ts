import { NextRequest } from 'next/server'
import { prisma, Prisma } from '@typing-adventure/db'
import { mergeChildProgress, normalizeChildProgress } from '@typing-adventure/game-engine'
import { getSessionUser } from '@/lib/auth'
import { ok, err, unauthorized } from '@/lib/api-response'
import { putSchema } from '@/lib/progress-schema'

export async function GET() {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  try {
    const row = await prisma.childProgress.findUnique({
      where: { userId: user.id },
      select: { data: true },
    })
    return ok(normalizeChildProgress(row?.data ?? null))
  } catch {
    return err('Failed to fetch progress', 500)
  }
}

export async function PUT(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return err('Invalid JSON')
  }
  const parsed = putSchema.safeParse(body)
  if (!parsed.success) {
    return err(parsed.error.errors[0].message)
  }

  try {
    const incoming = normalizeChildProgress(parsed.data.data)
    const merged = await prisma.$transaction(async (tx) => {
      const row = await tx.childProgress.findUnique({
        where: { userId: user.id },
        select: { data: true },
      })
      const next =
        parsed.data.replace || !row
          ? incoming
          : mergeChildProgress(normalizeChildProgress(row.data), incoming)
      const data = next as unknown as Prisma.InputJsonObject
      await tx.childProgress.upsert({
        where: { userId: user.id },
        create: { userId: user.id, data },
        update: { data },
      })
      return next
    })
    return ok(merged)
  } catch {
    return err('Failed to save progress', 500)
  }
}
