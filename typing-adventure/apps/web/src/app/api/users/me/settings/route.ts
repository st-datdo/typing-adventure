import { NextRequest } from 'next/server'
import { prisma, Prisma } from '@typing-adventure/db'
import { getSessionUser } from '@/lib/auth'
import { ok, err, unauthorized } from '@/lib/api-response'
import { pickKnownSettings, userSettingsSchema } from '@/lib/settings-schema'

export async function PUT(req: NextRequest) {
  const user = await getSessionUser()
  if (!user) return unauthorized()

  try {
    const body = await req.json()
    const parsed = userSettingsSchema.safeParse(body)
    if (!parsed.success) {
      return err(parsed.error.errors[0].message)
    }

    const current = await prisma.user.findUnique({
      where: { id: user.id },
      select: { settings: true },
    })

    const merged = { ...pickKnownSettings(current?.settings), ...parsed.data }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { settings: merged as Prisma.InputJsonObject },
      select: { settings: true },
    })

    return ok(updated.settings)
  } catch {
    return err('Failed to update settings', 500)
  }
}
