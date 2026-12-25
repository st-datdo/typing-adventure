'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { profileLoad } from '@/lib/login-loads'
import { invalidateUserLoads } from '@/lib/user-load'
import { useSettingsStore } from '@/stores/settings-store'

export function useProfileSync(): boolean {
  const { data: session, status } = useSession()
  const [ready, setReady] = useState(false)
  const userId = session?.user?.id ?? null

  useEffect(() => {
    if (status === 'loading') return
    const settings = useSettingsStore.getState()
    if (!userId) {
      invalidateUserLoads()
      settings.setIsLoggedIn(false)
      setReady(true)
      return
    }
    settings.setIsLoggedIn(true)
    if (profileLoad.isLoaded(userId)) {
      setReady(true)
      return
    }
    let active = true
    void profileLoad.run(userId).then(() => {
      if (active) setReady(true)
    })
    return () => {
      active = false
    }
  }, [status, userId])

  return ready
}
