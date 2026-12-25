import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { prisma } from '@typing-adventure/db'
import { GET } from '@/app/api/users/[id]/route'

const auth = vi.hoisted(() => ({ userId: '' }))

vi.mock('@/lib/auth', () => ({
  getSessionUser: async () => ({ id: auth.userId, email: null, name: 'Racer' }),
}))

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
const prefix = `it-idx-${runId}-`
const uid = (name: string) => `${prefix}${name}`

async function indexesOf(table: string): Promise<Record<string, string>> {
  const rows = await prisma.$queryRaw<{ indexname: string; indexdef: string }[]>`
    select indexname::text, indexdef from pg_indexes
    where schemaname = current_schema() and tablename = ${table}`
  return Object.fromEntries(
    rows.map((r) => [r.indexname, r.indexdef.slice(r.indexdef.indexOf('('))]),
  )
}

beforeAll(async () => {
  const rows = await prisma.$queryRaw<{ schema: string }[]>`select current_schema() as schema`
  expect(rows[0].schema).toMatch(/^wt_[a-z0-9_]+$/)
})

afterEach(async () => {
  await prisma.raceResult.deleteMany({ where: { userId: { startsWith: prefix } } })
  await prisma.raceRoom.deleteMany({ where: { id: { startsWith: prefix } } })
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } })
})

afterAll(async () => {
  await prisma.$disconnect()
})

describe('integration: database indexes', () => {
  it('AC-01: RaceResult has an index on userId and createdAt desc', async () => {
    const indexes = await indexesOf('RaceResult')
    expect(indexes['RaceResult_userId_createdAt_idx']).toBe('("userId", "createdAt" DESC)')
    expect(indexes['RaceResult_roomId_userId_key']).toBe('("roomId", "userId")')
  })

  it.each([
    ['GameSession', 'GameSession_gameMode_level_idx'],
    ['User', 'User_email_idx'],
    ['UserAchievement', 'UserAchievement_userId_idx'],
  ])('AC-02: %s no longer has %s', async (table, name) => {
    expect(Object.keys(await indexesOf(table))).not.toContain(name)
  })

  it('AC-02: the indexes still in use are kept', async () => {
    expect(await indexesOf('GameSession')).toMatchObject({
      GameSession_gameMode_level_userId_score_createdAt_idx:
        '("gameMode", level, "userId", score DESC, "createdAt")',
      GameSession_userId_createdAt_idx: '("userId", "createdAt" DESC)',
      GameSession_createdAt_idx: '("createdAt")',
    })
    expect(await indexesOf('User')).toMatchObject({ User_parentId_idx: '("parentId")' })
  })

  it('AC-03: GameSession has no wpm index', async () => {
    const indexes = await indexesOf('GameSession')
    expect(Object.keys(indexes)).not.toContain('GameSession_wpm_idx')
    expect(Object.values(indexes).filter((columns) => columns.includes('wpm'))).toEqual([])
  })

  it('AC-04: a duplicate email is rejected and null emails are allowed', async () => {
    const email = `${prefix}dup@int.test`
    await prisma.user.create({ data: { id: uid('a'), email } })
    await expect(prisma.user.create({ data: { id: uid('b'), email } })).rejects.toMatchObject({
      code: 'P2002',
    })
    await prisma.user.create({ data: { id: uid('null-1'), email: null } })
    await prisma.user.create({ data: { id: uid('null-2'), email: null } })
    expect(
      await prisma.user.count({ where: { id: { startsWith: uid('null-') }, email: null } }),
    ).toBe(2)
  })

  it('AC-04: a duplicate achievement of one user is rejected', async () => {
    await prisma.user.createMany({ data: [{ id: uid('a') }, { id: uid('b') }] })
    const unlock = (user: string) =>
      prisma.userAchievement.create({ data: { userId: uid(user), achievementId: 'first_game' } })
    await unlock('a')
    await expect(unlock('a')).rejects.toMatchObject({ code: 'P2002' })
    await expect(unlock('b')).resolves.toMatchObject({ userId: uid('b') })
  })

  it('AC-05: the latest 20 of 20000 race results use the userId index', async () => {
    const rollback = new Error('rollback')
    let plan = ''
    await expect(
      prisma.$transaction(
        async (tx) => {
          await tx.user.createMany({
            data: Array.from({ length: 200 }, (_, i) => ({ id: uid(`bulk-${i}`) })),
          })
          await tx.raceRoom.createMany({
            data: Array.from({ length: 100 }, (_, i) => ({
              id: uid(`room-${i}`),
              code: uid(`room-${i}`),
              text: 'abc',
              level: 'easy',
            })),
          })
          const inserted = await tx.$executeRaw`
            insert into "RaceResult"
              (id, "roomId", "userId", wpm, accuracy, position, "createdAt")
            select ${prefix}::text || i, ${uid('room-')}::text || (i / 200),
              ${uid('bulk-')}::text || (i % 200), 40, 90, 1,
              timestamp '2098-01-01' + i * interval '1 minute'
            from generate_series(0, 19999) as i`
          expect(inserted).toBe(20000)
          await tx.$executeRaw`analyze "RaceResult"`
          const rows = await tx.$queryRaw<{ 'QUERY PLAN': string }[]>`
            explain select wpm, accuracy, position, "finishTime", "createdAt" from "RaceResult"
            where "userId" = ${uid('bulk-7')} order by "createdAt" desc limit 20`
          plan = rows.map((r) => r['QUERY PLAN']).join('\n')
          throw rollback
        },
        { timeout: 60_000, maxWait: 10_000 },
      ),
    ).rejects.toBe(rollback)
    expect(plan).toContain('RaceResult_userId_createdAt_idx')
  }, 90_000)

  it('AC-06: GET returns the latest 20 of 25 race results, newest first', async () => {
    auth.userId = uid('racer')
    await prisma.user.create({ data: { id: auth.userId, name: 'Racer' } })
    const order = Array.from({ length: 25 }, (_, i) => (i * 7) % 25)
    await prisma.raceRoom.createMany({
      data: order.map((n) => ({
        id: uid(`race-${n}`),
        code: uid(`race-${n}`),
        text: 'abc',
        level: 'easy',
      })),
    })
    const at = (n: number) => new Date(Date.UTC(2098, 0, 1 + n))
    await prisma.raceResult.createMany({
      data: order.map((n) => ({
        roomId: uid(`race-${n}`),
        userId: auth.userId,
        wpm: 10 + n,
        accuracy: 90,
        position: 1,
        createdAt: at(n),
      })),
    })

    const res = await GET(new NextRequest(`http://localhost/api/users/${auth.userId}`), {
      params: Promise.resolve({ id: auth.userId }),
    })
    expect(res.status).toBe(200)
    const { data } = await res.json()
    const latest = Array.from({ length: 20 }, (_, i) => 24 - i)
    expect(
      data.raceResults.map((r: { createdAt: string; room: { code: string } }) => [
        r.room.code,
        r.createdAt,
      ]),
    ).toEqual(latest.map((n) => [uid(`race-${n}`), at(n).toISOString()]))
  })
})
