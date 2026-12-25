import { t, tReplace } from '@typing-adventure/i18n'
import type { Lang } from '@typing-adventure/game-engine'

const DAY_MS = 86400000

export function formatLastActive(lang: Lang, dateStr: string | null, now: Date): string {
  if (!dateStr) return '—'
  const date = new Date(dateStr)
  const diffDays = Math.floor((now.getTime() - date.getTime()) / DAY_MS)
  if (diffDays === 0) return t(lang, 'lastActiveToday')
  if (diffDays === 1) return t(lang, 'lastActiveYesterday')
  if (diffDays < 7) return tReplace(lang, 'lastActiveDaysAgo', diffDays)
  return date.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    month: 'short',
    day: 'numeric',
  })
}
