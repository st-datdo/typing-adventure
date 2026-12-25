'use client'

import { useEffect, useState } from 'react'
import { DailyChallenge } from '@/components/daily/DailyChallenge'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { useProfileSync } from '@/hooks/useProfileSync'
import { useSettingsStore } from '@/stores/settings-store'

export default function DailyPage() {
  const [hydrated, setHydrated] = useState(false)
  const profileReady = useProfileSync()

  useEffect(() => {
    if (useSettingsStore.persist.hasHydrated()) {
      setHydrated(true)
      return
    }
    return useSettingsStore.persist.onFinishHydration(() => setHydrated(true))
  }, [])

  if (!hydrated || !profileReady) return <LoadingScreen icon="📅" />

  return <DailyChallenge />
}
