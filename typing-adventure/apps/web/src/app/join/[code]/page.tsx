'use client'

import { use } from 'react'
import { JoinClassroom } from '@/components/classroom/JoinClassroom'

export default function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params)
  return <JoinClassroom key={code} code={code} />
}
