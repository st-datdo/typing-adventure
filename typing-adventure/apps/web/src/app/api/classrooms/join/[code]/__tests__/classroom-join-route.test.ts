import { beforeEach, describe, expect, it, vi } from 'vitest'

interface Row {
  id: string
  name: string | null
  avatar: string
  parentId: string | null
  email: string | null
}

interface UserWhere {
  id?: string
  parentId?: string
  OR?: UserWhere[]
}

const ROWS: Row[] = [
  { id: 'kid1', name: 'An', avatar: '🦊', parentId: 'parent', email: null },
  { id: 'kid2', name: null, avatar: '🐶', parentId: 'parent', email: null },
  { id: 'parent', name: 'Lan', avatar: '👩', parentId: null, email: 'lan@x.io' },
  { id: 'stranger-kid', name: 'Bo', avatar: '🐼', parentId: 'stranger', email: null },
]

const db = vi.hoisted(() => ({
  classroom: vi.fn(),
  findMany: vi.fn(),
  findUnique: vi.fn(),
  createMany: vi.fn(),
}))
const getSessionUser = vi.hoisted(() => vi.fn())

vi.mock('@typing-adventure/db', () => ({
  prisma: {
    classroom: { findUnique: db.classroom },
    user: { findMany: db.findMany, findUnique: db.findUnique },
    classroomMember: { createMany: db.createMany },
  },
}))
vi.mock('@/lib/auth', () => ({ getSessionUser }))

const matches = (row: Row, where: UserWhere): boolean =>
  (where.id === undefined || row.id === where.id) &&
  (where.parentId === undefined || row.parentId === where.parentId) &&
  (where.OR === undefined || where.OR.some((part) => matches(row, part)))

const load = async () => {
  vi.resetModules()
  return import('../route')
}

let route: Awaited<ReturnType<typeof load>>

const context = (code: string) => ({ params: Promise.resolve({ code }) })
const get = (code = 'abc') => route.GET(new Request('http://localhost/api'), context(code))
const postRaw = (body: string, code = 'abc') =>
  route.POST(new Request('http://localhost/api', { method: 'POST', body }), context(code))
const post = (userId: unknown, code = 'abc') => postRaw(JSON.stringify({ userId }), code)

const asParent = () => getSessionUser.mockResolvedValue({ id: 'parent', parentId: null })
const asKid = () => getSessionUser.mockResolvedValue({ id: 'kid1', parentId: 'parent' })

beforeEach(async () => {
  route = await load()
  getSessionUser.mockReset()
  asParent()
  db.classroom
    .mockReset()
    .mockImplementation(async ({ where }: { where: { inviteCode: string } }) =>
      where.inviteCode === 'abc' ? { id: 'c1', name: 'Lớp 3A' } : null,
    )
  db.findMany.mockReset().mockImplementation(async ({ where }: { where: UserWhere }) =>
    ROWS.filter((row) => matches(row, where)).map((row) => ({
      ...row,
      classroomMembers: row.id === 'kid1' ? [{ id: 'm1' }] : [],
    })),
  )
  db.findUnique
    .mockReset()
    .mockImplementation(
      async ({ where }: { where: { id: string } }) =>
        ROWS.find((row) => row.id === where.id) ?? null,
    )
  db.createMany.mockReset().mockResolvedValue({ count: 1 })
})

describe('GET /api/classrooms/join/[code]', () => {
  it('AC-01 AC-06 a parent sees themselves first, then the children, and nothing private', async () => {
    const res = await get()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      success: true,
      data: {
        name: 'Lớp 3A',
        profiles: [
          { id: 'parent', name: 'Lan', avatar: '👩', joined: false },
          { id: 'kid1', name: 'An', avatar: '🦊', joined: true },
          { id: 'kid2', name: null, avatar: '🐶', joined: false },
        ],
      },
    })
  })

  it('AC-01 a child session sees only itself', async () => {
    asKid()
    const { data } = await (await get()).json()
    expect(data.profiles).toEqual([{ id: 'kid1', name: 'An', avatar: '🦊', joined: true }])
  })

  it('asks for a new login when the account no longer exists', async () => {
    getSessionUser.mockResolvedValue({ id: 'gone', parentId: null })
    expect((await get()).status).toBe(401)
  })
})

describe('POST /api/classrooms/join/[code]', () => {
  it.each(['parent', 'kid1', 'kid2'])('AC-03 a parent can add %s', async (userId) => {
    const res = await post(userId)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      success: true,
      data: { joined: true, alreadyMember: false },
    })
    expect(db.createMany.mock.calls).toEqual([
      [{ data: [{ classroomId: 'c1', userId }], skipDuplicates: true }],
    ])
  })

  it('AC-03 a child session can add itself', async () => {
    asKid()
    expect((await post('kid1')).status).toBe(200)
  })

  it('AC-02 reports an existing membership', async () => {
    db.createMany.mockResolvedValue({ count: 0 })
    const res = await post('kid1')
    expect(res.status).toBe(200)
    expect((await res.json()).data).toEqual({ joined: true, alreadyMember: true })
  })

  it.each([
    ['a child adding a sibling', asKid, 'kid2'],
    ['a child adding the parent', asKid, 'parent'],
    ['a parent adding the child of another family', asParent, 'stranger-kid'],
    ['an unknown user', asParent, 'nobody'],
  ])('AC-06 refuses %s with 403', async (_name, signIn, userId) => {
    signIn()
    const res = await post(userId)
    expect(res.status).toBe(403)
    expect((await res.json()).error).toBe('profile_not_allowed')
    expect(db.createMany).not.toHaveBeenCalled()
  })

  it.each([
    ['broken JSON', '{"userId":'],
    ['an empty body', ''],
    ['null', 'null'],
    ['a missing userId', '{}'],
    ['a number', '{"userId":1}'],
    ['an empty userId', '{"userId":""}'],
  ])('AC-06 refuses %s with 400', async (_name, body) => {
    const res = await postRaw(body)
    expect(res.status).toBe(400)
    expect(db.createMany).not.toHaveBeenCalled()
  })
})

describe.each([
  ['GET', (code?: string) => get(code)],
  ['POST', (code?: string) => post('parent', code)],
])('%s guards', (_method, call) => {
  it('AC-06 needs a session', async () => {
    getSessionUser.mockResolvedValue(null)
    expect((await call()).status).toBe(401)
    expect(db.classroom).not.toHaveBeenCalled()
  })

  it.each(['a b', 'a%20b', '../x', '', 'x'.repeat(65)])(
    'AC-06 answers 400 for the malformed code %j',
    async (code) => {
      const res = await call(code)
      expect(res.status).toBe(400)
      expect((await res.json()).error).toBe('invite_not_found')
      expect(db.classroom).not.toHaveBeenCalled()
    },
  )

  it('AC-06 answers 404 for an unknown code', async () => {
    const res = await call('unknown')
    expect(res.status).toBe(404)
    expect((await res.json()).error).toBe('invite_not_found')
    expect(db.createMany).not.toHaveBeenCalled()
  })

  it('hides database errors', async () => {
    db.classroom.mockRejectedValue(new Error('secret table'))
    const res = await call()
    expect(res.status).toBe(500)
    expect(JSON.stringify(await res.json())).not.toContain('secret')
  })
})

describe('rate limit', () => {
  it('AC-06 GET and POST share 30 tries per user', async () => {
    for (let i = 0; i < 15; i++) {
      expect((await get('unknown')).status).toBe(404)
      expect((await post('parent', 'unknown')).status).toBe(404)
    }
    for (const res of [await get(), await post('parent')]) {
      expect(res.status).toBe(429)
      expect(Number(res.headers.get('Retry-After'))).toBeGreaterThan(0)
    }
    expect(db.createMany).not.toHaveBeenCalled()
    asKid()
    expect((await get()).status).toBe(200)
  })
})
