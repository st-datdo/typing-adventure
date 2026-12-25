import { createHmac, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'

export const DAILY_TICKET_MAX_AGE_MS = 30 * 60 * 1000

const PREFIX = 'daily-ticket:v1:'

const payloadSchema = z.object({
  userId: z.string().min(1),
  dayKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  issuedAt: z.number().int(),
})

export type DailyTicketPayload = z.infer<typeof payloadSchema>

function sign(body: string): Buffer {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET is not set')
  return createHmac('sha256', secret).update(`${PREFIX}${body}`).digest()
}

function readPayload(body: string): DailyTicketPayload | null {
  try {
    const parsed = payloadSchema.safeParse(
      JSON.parse(Buffer.from(body, 'base64url').toString('utf8')),
    )
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export function issueDailyTicket({ userId, dayKey, issuedAt }: DailyTicketPayload): string {
  const body = Buffer.from(JSON.stringify({ userId, dayKey, issuedAt })).toString('base64url')
  return `${body}.${sign(body).toString('base64url')}`
}

export function verifyDailyTicket(
  ticket: string,
  userId: string,
  now: number,
): Pick<DailyTicketPayload, 'dayKey' | 'issuedAt'> | null {
  const [body, signature, ...rest] = ticket.split('.')
  const expected = sign(body)
  if (!signature || rest.length > 0) return null
  const given = Buffer.from(signature, 'base64url')
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null

  const payload = readPayload(body)
  if (!payload || payload.userId !== userId) return null
  const age = now - payload.issuedAt
  if (age < 0 || age > DAILY_TICKET_MAX_AGE_MS) return null
  return { dayKey: payload.dayKey, issuedAt: payload.issuedAt }
}
