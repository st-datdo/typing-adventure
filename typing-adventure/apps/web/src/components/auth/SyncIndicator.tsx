'use client'

import { useSession } from 'next-auth/react'
import { t, type TranslationKey } from '@typing-adventure/i18n'
import { useSettingsStore } from '@/stores/settings-store'

interface SyncIndicatorProps {
  status: 'idle' | 'syncing' | 'saved' | 'offline'
}

const LABEL_KEYS: Record<Exclude<SyncIndicatorProps['status'], 'idle'>, TranslationKey> = {
  saved: 'syncSaved',
  syncing: 'syncSyncing',
  offline: 'syncOffline',
}

export function SyncIndicator({ status }: SyncIndicatorProps) {
  const { data: session } = useSession()
  const lang = useSettingsStore((s) => s.lang)

  if (!session || status === 'idle') return null

  return (
    <div className={`sync-indicator sync--${status}`} role="status">
      {t(lang, LABEL_KEYS[status])}
    </div>
  )
}
