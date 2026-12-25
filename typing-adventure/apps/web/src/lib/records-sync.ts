import { getHistory, getStats } from '@/lib/api/sessions'
import { HISTORY_LIMIT, toHistoryEntry } from '@/lib/session-history'
import { useRecordsStore } from '@/stores/records-store'

export async function syncRecordsOnLogin(isCurrent: () => boolean = () => true): Promise<boolean> {
  const known = new Set(useRecordsStore.getState().history)
  const [stats, history] = await Promise.all([getStats(), getHistory(1, HISTORY_LIMIT)])
  if (!stats.success || !stats.data || !history.success || !history.data) return false
  if (!isCurrent()) return false
  const records = useRecordsStore.getState()
  const pending = records.history.filter((entry) => !known.has(entry))
  records.loadFromServer(stats.data, history.data.map(toHistoryEntry), pending)
  return true
}
