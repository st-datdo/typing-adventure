import type { ProgressReport, ReportPeriod } from '@typing-adventure/game-engine'
import { apiClient } from './client'

export interface ProgressReportData {
  student: { id: string; name: string | null; avatar: string }
  report: ProgressReport
}

export function getProgressReport(days: ReportPeriod, studentId?: string, signal?: AbortSignal) {
  const query = new URLSearchParams({ days: String(days) })
  if (studentId) query.set('student', studentId)
  return apiClient<ProgressReportData>(`/api/reports/progress?${query}`, { signal })
}
