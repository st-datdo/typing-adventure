import { getDailyKey } from '@typing-adventure/game-engine'
import type { Lang } from '@typing-adventure/game-engine'

export function isOverdue(deadline: string | null, now: Date): boolean {
  return deadline !== null && getDailyKey(new Date(deadline)) < getDailyKey(now)
}

export function formatDeadline(deadline: string, lang: Lang): string {
  const [year, month, day] = getDailyKey(new Date(deadline)).split('-')
  if (lang === 'vi') return `${day}/${month}/${year}`
  return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))).toLocaleDateString(
    'en-US',
    { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' },
  )
}
