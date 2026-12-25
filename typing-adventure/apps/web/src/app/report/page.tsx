import { ProgressReport } from '@/components/report/ProgressReport'

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<{ student?: string | string[] }>
}) {
  const { student } = await searchParams
  const studentId = (Array.isArray(student) ? student[0] : student) || undefined
  return <ProgressReport key={studentId ?? ''} studentId={studentId} />
}
