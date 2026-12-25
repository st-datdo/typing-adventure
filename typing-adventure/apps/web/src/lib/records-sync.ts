import { getHistory, getStats } from '@/lib/api/sessions'
import { HISTORY_LIMIT, toHistoryEntry } from '@/lib/session-history'
import { useRecordsStore } from '@/stores/records-store'

export async function syncRecordsOnLogin(): Promise<void> {
  const [stats, history] = await Promise.all([getStats(), getHistory(1, HISTORY_LIMIT)])
  if (!stats.success || !stats.data) return
  const entries = history.success && history.data ? history.data.map(toHistoryEntry) : []
  useRecordsStore.getState().loadFromServer(stats.data, entries)
}
