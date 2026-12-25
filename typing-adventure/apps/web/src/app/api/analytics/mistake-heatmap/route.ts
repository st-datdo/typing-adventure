import { requireAdmin } from '@/lib/admin-guard'
import { ok, err } from '@/lib/api-response'
import { sumMistakesByKey } from '@/lib/mistake-heatmap-query'

export async function GET(request: Request) {
  const { error } = await requireAdmin()
  if (error) return error

  const url = new URL(request.url)
  const period = url.searchParams.get('period') ?? 'weekly'

  try {
    const now = new Date()
    const startDate = new Date(now)

    if (period === 'daily') {
      startDate.setDate(startDate.getDate() - 1)
    } else if (period === 'weekly') {
      startDate.setDate(startDate.getDate() - 7)
    } else if (period === 'monthly') {
      startDate.setMonth(startDate.getMonth() - 1)
    } else {
      // all time — cap to last 365 days
      startDate.setFullYear(startDate.getFullYear() - 1)
    }

    return ok(await sumMistakesByKey(startDate))
  } catch {
    return err('Failed to fetch mistake heatmap', 500)
  }
}
