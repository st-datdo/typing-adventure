'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { t } from '@typing-adventure/i18n'
import { canTakeTypingTest } from '@typing-adventure/game-engine'
import { TypingTest } from '@/components/typing-test/TypingTest'
import { useSettingsStore } from '@/stores/settings-store'
import { useProfileSync } from '@/hooks/useProfileSync'
import { LoadingScreen } from '@/components/ui/LoadingScreen'

export default function TypingTestPage() {
  const [hydrated, setHydrated] = useState(false)
  const profileReady = useProfileSync()
  const ageGroup = useSettingsStore((s) => s.ageGroup)
  const lang = useSettingsStore((s) => s.lang)

  useEffect(() => {
    if (useSettingsStore.persist.hasHydrated()) {
      setHydrated(true)
      return
    }
    return useSettingsStore.persist.onFinishHydration(() => setHydrated(true))
  }, [])

  if (!hydrated || !profileReady) return <LoadingScreen icon="📜" />

  if (!canTakeTypingTest(ageGroup)) {
    return (
      <div className="typing-test">
        <section className="ui-card typing-test__panel">
          <p>{t(lang, 'ttNotAllowed')}</p>
          <Link href="/" className="ui-btn ui-btn--primary">
            {t(lang, 'ttBackHome')}
          </Link>
        </section>
      </div>
    )
  }

  return <TypingTest />
}
