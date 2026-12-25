import { createHmac } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DAILY_TICKET_MAX_AGE_MS, issueDailyTicket, verifyDailyTicket } from '../daily-ticket'

const SECRET = 'unit-test'
const NOW = Date.parse('2026-12-11T03:00:00Z')
const PAYLOAD = { userId: 'u1', dayKey: '2026-12-11', issuedAt: NOW }

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
const sign = (body: string, prefix = 'daily-ticket:v1:') =>
  createHmac('sha256', SECRET).update(`${prefix}${body}`).digest('base64url')

beforeEach(() => {
  vi.stubEnv('AUTH_SECRET', SECRET)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('daily ticket', () => {
  it('DCU-02: a fresh ticket gives back its day and issue time', () => {
    const ticket = issueDailyTicket(PAYLOAD)
    expect(verifyDailyTicket(ticket, 'u1', NOW)).toEqual({ dayKey: '2026-12-11', issuedAt: NOW })
  })

  it('DCU-02: lives for exactly 30 minutes', () => {
    expect(DAILY_TICKET_MAX_AGE_MS).toBe(30 * 60 * 1000)
    const ticket = issueDailyTicket(PAYLOAD)
    expect(verifyDailyTicket(ticket, 'u1', NOW + DAILY_TICKET_MAX_AGE_MS)).not.toBeNull()
    expect(verifyDailyTicket(ticket, 'u1', NOW + DAILY_TICKET_MAX_AGE_MS + 1)).toBeNull()
  })

  it('DCU-02: rejects a ticket issued in the future', () => {
    expect(verifyDailyTicket(issueDailyTicket(PAYLOAD), 'u1', NOW - 1)).toBeNull()
  })

  it('DCU-02: rejects the ticket of another user', () => {
    expect(verifyDailyTicket(issueDailyTicket(PAYLOAD), 'u2', NOW)).toBeNull()
  })

  it('DCU-02: rejects a changed payload or signature', () => {
    const [body, signature] = issueDailyTicket(PAYLOAD).split('.')
    const earlier = encode({ ...PAYLOAD, issuedAt: NOW - 60_000 })
    const flipped = `${signature[0] === 'A' ? 'B' : 'A'}${signature.slice(1)}`
    for (const forged of [
      `${earlier}.${signature}`,
      `${body}.${flipped}`,
      `${body}.${signature.slice(1)}`,
      `${body}.${signature}.x`,
      `${body}.`,
      body,
      '.',
      '',
      'é.é',
    ]) {
      expect(verifyDailyTicket(forged, 'u1', NOW), forged).toBeNull()
    }
  })

  it('DCU-02: rejects a signature made for another purpose or with another key', () => {
    const body = encode(PAYLOAD)
    expect(verifyDailyTicket(`${body}.${sign(body)}`, 'u1', NOW)).not.toBeNull()
    expect(verifyDailyTicket(`${body}.${sign(body, '')}`, 'u1', NOW)).toBeNull()
    const ticket = issueDailyTicket(PAYLOAD)
    vi.stubEnv('AUTH_SECRET', 'other-key')
    expect(verifyDailyTicket(ticket, 'u1', NOW)).toBeNull()
  })

  it('DCU-02: rejects a signed payload with the wrong shape', () => {
    for (const payload of [
      null,
      {},
      { ...PAYLOAD, dayKey: 'today' },
      { ...PAYLOAD, issuedAt: String(NOW) },
      { userId: 'u1', dayKey: '2026-12-11' },
    ]) {
      const body = encode(payload)
      expect(verifyDailyTicket(`${body}.${sign(body)}`, 'u1', NOW)).toBeNull()
    }
    const notJson = Buffer.from('nope').toString('base64url')
    expect(verifyDailyTicket(`${notJson}.${sign(notJson)}`, 'u1', NOW)).toBeNull()
  })

  it('DCU-02: throws without AUTH_SECRET', () => {
    const ticket = issueDailyTicket(PAYLOAD)
    vi.stubEnv('AUTH_SECRET', '')
    expect(() => issueDailyTicket(PAYLOAD)).toThrow()
    expect(() => verifyDailyTicket(ticket, 'u1', NOW)).toThrow()
  })
})
