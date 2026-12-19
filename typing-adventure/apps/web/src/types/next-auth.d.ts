import type { DefaultSession } from 'next-auth'

declare module 'next-auth' {
  interface User {
    parentId?: string | null
  }

  interface Session {
    user: {
      id: string
      parentId: string | null
    } & DefaultSession['user']
  }
}
