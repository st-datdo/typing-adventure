import { prisma } from '@typing-adventure/db'

export async function sumMistakesByKey(since: Date): Promise<Record<string, number>> {
  const rows = await prisma.$queryRaw<{ key: string; total: string }[]>`
    SELECT e.key AS key, SUM((e.value #>> '{}')::numeric)::text AS total
    FROM "GameSession" s
    CROSS JOIN LATERAL jsonb_each(
      CASE WHEN jsonb_typeof(s."mistakeMap") = 'object' THEN s."mistakeMap" ELSE '{}'::jsonb END
    ) AS e(key, value)
    WHERE s."createdAt" >= CAST(${since.toISOString()}::text AS timestamp)
      AND jsonb_typeof(e.value) = 'number'
    GROUP BY e.key
    ORDER BY SUM((e.value #>> '{}')::numeric) DESC, e.key COLLATE "C"
  `

  const totals: Record<string, number> = {}
  for (const { key, total } of rows) {
    totals[key] = Number(total)
  }
  return totals
}
