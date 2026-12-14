import type { Level } from '@typing-adventure/game-engine'
import { Certificate } from '@/components/typing-test/Certificate'

const LEVELS: Level[] = ['easy', 'medium', 'hard']

export default async function CertificatePage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string | string[] }>
}) {
  const { level } = await searchParams
  const value = Array.isArray(level) ? level[0] : level
  const picked = LEVELS.find((l) => l === value) ?? 'easy'
  return <Certificate level={picked} />
}
