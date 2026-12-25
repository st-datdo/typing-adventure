import NextAuth, * as nextAuthExports from 'next-auth'
import type { Session } from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import Google from 'next-auth/providers/google'
import { prisma } from '@typing-adventure/db'
import bcrypt from 'bcryptjs'
import { authorizeChildPin, householdIdOf, type ChildPinCode } from '@/lib/child-auth'
import { findGoogleUser, resolveGoogleUser } from '@/lib/google-account'
import { googleErrorPath } from '@/lib/google-error'

function childPinSignInError(code: ChildPinCode) {
  const error = new nextAuthExports.CredentialsSignin()
  error.code = code
  return error
}

let currentSession: () => Promise<Session | null> = async () => null

const nextAuth = NextAuth({
  session: { strategy: 'jwt' },
  pages: {
    signIn: '/login',
  },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID ?? '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
    }),
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        const email = credentials.email as string
        const password = credentials.password as string

        const user = await prisma.user.findUnique({ where: { email } })
        if (!user?.passwordHash) return null

        const valid = await bcrypt.compare(password, user.passwordHash)
        if (!valid) return null

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.avatar,
          parentId: user.parentId,
        }
      },
    }),
    Credentials({
      id: 'child-pin',
      name: 'child-pin',
      credentials: {
        childId: { label: 'Child', type: 'text' },
        pin: { label: 'PIN', type: 'password' },
      },
      async authorize(credentials) {
        const session = await currentSession()
        const result = await authorizeChildPin(
          { childId: credentials?.childId, pin: credentials?.pin },
          householdIdOf(session?.user),
          Date.now(),
        )
        if (!result.ok) throw childPinSignInError(result.code)
        return result.user
      },
    }),
  ],
  callbacks: {
    authorized({ auth }) {
      return !!auth?.user
    },
    async signIn({ account, profile }) {
      if (account?.provider !== 'google') return true
      const result = await resolveGoogleUser({
        providerAccountId: account.providerAccountId,
        email: profile?.email,
        emailVerified: profile?.email_verified,
        name: profile?.name,
      })
      return result.ok || googleErrorPath(result.code)
    },
    async jwt({ token, user, account }) {
      if (account?.provider === 'google') {
        const googleUser = await findGoogleUser(account.providerAccountId)
        if (!googleUser) throw new Error('Google user not found after sign-in')
        token.id = googleUser.id
        token.sub = googleUser.id
        token.name = googleUser.name
        token.email = googleUser.email
        token.picture = googleUser.avatar
        token.parentId = googleUser.parentId
      } else if (user) {
        token.id = user.id
        token.parentId = user.parentId ?? null
      }
      return token
    },
    async session({ session, token }) {
      if (session.user && typeof token.id === 'string') {
        session.user.id = token.id
        session.user.parentId = typeof token.parentId === 'string' ? token.parentId : null
      }
      return session
    },
  },
})

export const { handlers, auth, signIn, signOut } = nextAuth

currentSession = () => auth()

export interface SessionUser {
  id: string
  email?: string | null
  name?: string | null
  parentId: string | null
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth()
  if (!session?.user?.id) return null
  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    parentId: session.user.parentId ?? null,
  }
}
