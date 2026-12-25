import { getProfile } from '@/lib/api/users'

export type AdminCheck = { userId: string; result: 'admin' | 'denied' | 'error' }

export async function checkAdminAccess(
  userId: string,
  loadProfile: typeof getProfile = getProfile,
): Promise<AdminCheck> {
  try {
    const res = await loadProfile()
    if (!res.success || !res.data) return { userId, result: 'error' }
    return { userId, result: res.data.role === 'ADMIN' ? 'admin' : 'denied' }
  } catch {
    return { userId, result: 'error' }
  }
}

export function resolveAdminView({
  status,
  userId,
  check,
}: {
  status: 'loading' | 'authenticated' | 'unauthenticated'
  userId: string | undefined
  check: AdminCheck | null
}): 'loading' | AdminCheck['result'] {
  if (!userId) return status === 'loading' ? 'loading' : 'denied'
  if (check?.userId !== userId) return 'loading'
  return check.result
}
