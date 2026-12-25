import { prisma } from '@typing-adventure/db'
import type { GoogleAccountCode } from './google-error'

export interface GoogleUser {
  id: string
  email: string | null
  name: string | null
  avatar: string
  parentId: string | null
}

export interface GoogleAccountInput {
  providerAccountId: string
  email?: string | null
  emailVerified?: unknown
  name?: string | null
}

export type GoogleAccountResult =
  | { ok: true; user: GoogleUser }
  | { ok: false; code: GoogleAccountCode }

type GoogleAccountDb = { user: Pick<typeof prisma.user, 'findFirst' | 'create'> }

const PROVIDER = 'google'
const USER_FIELDS = { id: true, email: true, name: true, avatar: true, parentId: true } as const

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002'
  )
}

export function findGoogleUser(
  providerAccountId: string,
  db: GoogleAccountDb = prisma,
): Promise<GoogleUser | null> {
  return db.user.findFirst({
    where: { provider: PROVIDER, providerAccountId },
    orderBy: { createdAt: 'asc' },
    select: USER_FIELDS,
  })
}

export async function resolveGoogleUser(
  input: GoogleAccountInput,
  db: GoogleAccountDb = prisma,
): Promise<GoogleAccountResult> {
  const { providerAccountId } = input
  const known = await findGoogleUser(providerAccountId, db)
  if (known) return { ok: true, user: known }

  const email = input.email?.trim().toLowerCase()
  if (!email || input.emailVerified !== true) return { ok: false, code: 'GoogleEmailUnverified' }

  const taken = await db.user.findFirst({
    where: { email: { equals: escapeLike(email), mode: 'insensitive' } },
    select: { id: true },
  })
  if (!taken) {
    try {
      const user = await db.user.create({
        data: {
          email,
          name: input.name?.trim() || null,
          provider: PROVIDER,
          providerAccountId,
          records: { create: {} },
        },
        select: USER_FIELDS,
      })
      return { ok: true, user }
    } catch (error) {
      if (!isUniqueViolation(error)) throw error
    }
  }

  const winner = await findGoogleUser(providerAccountId, db)
  return winner ? { ok: true, user: winner } : { ok: false, code: 'GoogleEmailTaken' }
}
