import { z } from 'zod'
import { buildProgressReport, getDailyKey, getReportRange } from '@typing-adventure/game-engine'
import type { ReportPeriod } from '@typing-adventure/game-engine'
import { ok, err, unauthorized } from '@/lib/api-response'
import { getSessionUser } from '@/lib/auth'
import { findReportDays } from '@/lib/progress-report-query'
import { findReportStudent } from '@/lib/report-access'

const querySchema = z.object({
  days: z
    .enum(['7', '30'])
    .default('7')
    .transform((days) => Number(days) as ReportPeriod),
  student: z.string().min(1).optional(),
})

export async function GET(req: Request) {
  try {
    const viewer = await getSessionUser()
    if (!viewer) return unauthorized()

    const parsed = querySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams))
    if (!parsed.success) return err(parsed.error.errors[0].message)
    const { days, student: studentId = viewer.id } = parsed.data

    const student = await findReportStudent(viewer, studentId)
    if (!student) return err('Student not found', 404)

    const today = getDailyKey(new Date())
    const { current, previous } = getReportRange(today, days)
    const rows = await findReportDays(student.id, previous.from, current.to)
    return ok({ student, report: buildProgressReport(rows, today, days) })
  } catch {
    return err('Failed to fetch progress report', 500)
  }
}
