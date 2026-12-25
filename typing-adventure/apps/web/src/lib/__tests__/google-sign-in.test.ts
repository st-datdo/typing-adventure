import { beforeEach, describe, expect, it, vi } from 'vitest'

interface FakeUser {
  id: string
  email: string | null
  name: string | null
  avatar: string
  parentId: string | null
  provider: string | null
  providerAccountId: string | null
}

interface Where {
  provider?: string
  providerAccountId?: string
  email?: { equals: string }
}

const db = vi.hoisted(() => ({
  users: [] as unknown[],
  user: { findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn() },
  userRecord: { upsert: vi.fn() },
}))
const users = db.users as FakeUser[]

type Account = { provider: string; providerAccountId: string; type: string }
type Token = Record<string, unknown>
interface Config {
  adapter?: {
    getUserByAccount: (key: { provider: string; providerAccountId: string }) => Promise<unknown>
  }
  callbacks: {
    signIn?: (params: object) => Promise<boolean | string>
    jwt: (params: object) => Promise<Token>
    session: (params: object) => Promise<{ user: Record<string, unknown> }>
  }
}
let captured: Config | undefined

vi.mock('next-auth', () => ({
  default: (config: Config) => {
    captured = config
    return { handlers: {}, auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() }
  },
}))
vi.mock('next-auth/providers/credentials', () => ({ default: () => ({ id: 'credentials' }) }))
vi.mock('next-auth/providers/google', () => ({ default: () => ({ id: 'google' }) }))
vi.mock('@typing-adventure/db', () => ({
  prisma: { user: db.user, userRecord: db.userRecord },
}))

const GOOGLE_ID = 'google-sub-1'
const TEMP_ID = 'authjs-temp-uuid'
const DB_ID = 'db-user-1'

const googleProfile = {
  sub: GOOGLE_ID,
  email: 'Mai@Example.com',
  email_verified: true as boolean | undefined,
  name: 'Mai',
  picture: 'https://lh3.example/mai.png',
}

async function loadConfig(): Promise<Config> {
  vi.resetModules()
  captured = undefined
  await import('../auth')
  return captured as unknown as Config
}

async function googleLogin(config: Config, profile: object = googleProfile) {
  const account: Account = { provider: 'google', providerAccountId: GOOGLE_ID, type: 'oidc' }
  const user = {
    id: TEMP_ID,
    name: googleProfile.name,
    email: googleProfile.email,
    image: googleProfile.picture,
  }
  if (config.adapter) {
    await config.adapter.getUserByAccount({
      provider: account.provider,
      providerAccountId: account.providerAccountId,
    })
  }
  const allowed = config.callbacks.signIn
    ? await config.callbacks.signIn({ user, account, profile })
    : true
  if (allowed !== true) return { redirect: allowed, token: null, session: null }
  const token = await config.callbacks.jwt({
    token: { name: user.name, email: user.email, picture: user.image, sub: user.id },
    user,
    account,
    profile,
    trigger: 'signIn',
  })
  return { redirect: null, token, session: await readSession(config, token) }
}

function readSession(config: Config, token: Token) {
  return config.callbacks.session({
    session: {
      user: { name: token.name, email: token.email, image: token.picture },
      expires: '2099-01-01',
    },
    token,
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  users.length = 0
  db.user.findFirst.mockImplementation(async ({ where }: { where: Where }) => {
    const found = users.find((u) =>
      where.email
        ? u.email?.toLowerCase() === where.email.equals.toLowerCase()
        : u.provider === where.provider && u.providerAccountId === where.providerAccountId,
    )
    return found ?? null
  })
  db.user.create.mockImplementation(async ({ data }: { data: Partial<FakeUser> }) => {
    const row: FakeUser = {
      id: DB_ID,
      email: data.email ?? null,
      name: data.name ?? null,
      avatar: '🧒',
      parentId: null,
      provider: data.provider ?? null,
      providerAccountId: data.providerAccountId ?? null,
    }
    users.push(row)
    return row
  })
})

describe('Google sign-in through the NextAuth config', () => {
  it('AC-01: signs in although the schema has no Account model', async () => {
    const result = await googleLogin(await loadConfig())
    expect(result.redirect).toBeNull()
    expect(users).toHaveLength(1)
  })

  it('AC-02: reuses the same user on the second sign-in and keeps its name and avatar', async () => {
    const config = await loadConfig()
    await googleLogin(config)
    users[0].name = 'Bé Mai'
    users[0].avatar = '🦊'
    const { session } = await googleLogin(config)
    expect(db.user.create).toHaveBeenCalledTimes(1)
    expect(session?.user).toMatchObject({ id: DB_ID, name: 'Bé Mai', image: '🦊' })
  })

  it('AC-03: the session id is the database id, not the Google or temporary id', async () => {
    const { session } = await googleLogin(await loadConfig())
    expect(session?.user.id).toBe(DB_ID)
    expect(session?.user.id).not.toBe(GOOGLE_ID)
    expect(session?.user.id).not.toBe(TEMP_ID)
    expect(session?.user.parentId).toBeNull()
  })

  it('AC-03: a later jwt call without an account keeps the id and does not query', async () => {
    const config = await loadConfig()
    const { token } = await googleLogin(config)
    vi.clearAllMocks()
    const next = await config.callbacks.jwt({ token })
    const session = await readSession(config, next)
    expect(session.user.id).toBe(DB_ID)
    expect(db.user.findFirst).not.toHaveBeenCalled()
    expect(db.user.findUnique).not.toHaveBeenCalled()
    expect(db.user.create).not.toHaveBeenCalled()
  })

  it.each([
    ['email_verified false', { ...googleProfile, email_verified: false }],
    ['email_verified missing', { ...googleProfile, email_verified: undefined }],
    ['email missing', { ...googleProfile, email: undefined }],
  ])('AC-04: rejects a new account with %s', async (_label, profile) => {
    const { redirect } = await googleLogin(await loadConfig(), profile)
    expect(redirect).toBe('/login?error=GoogleEmailUnverified')
    expect(db.user.create).not.toHaveBeenCalled()
  })

  it('AC-05: rejects an email that belongs to another user', async () => {
    users.push({
      id: 'password-user',
      email: 'mai@example.com',
      name: 'Lan',
      avatar: '🧒',
      parentId: null,
      provider: null,
      providerAccountId: null,
    })
    const { redirect } = await googleLogin(await loadConfig())
    expect(redirect).toBe('/login?error=GoogleEmailTaken')
    expect(db.user.create).not.toHaveBeenCalled()
  })

  it('AC-07: credentials sign-in keeps the id and parentId from authorize', async () => {
    const config = await loadConfig()
    const user = { id: 'kid-1', name: 'An', parentId: 'parent-1' }
    const account = { provider: 'child-pin', providerAccountId: 'kid-1', type: 'credentials' }
    expect(await config.callbacks.signIn?.({ user, account })).not.toBe(false)
    const token = await config.callbacks.jwt({ token: { sub: 'kid-1' }, user, account })
    const session = await readSession(config, token)
    expect(session.user).toMatchObject({ id: 'kid-1', parentId: 'parent-1' })
    expect(db.user.findFirst).not.toHaveBeenCalled()
  })
})
