'use client'

import { useCallback, useRef, useState } from 'react'
import type { Later } from '@/lib/timer-bag'

export interface KeyFlash {
  key: string
  id: number
}

export function useKeyFlash(
  later: Later,
  ms: number,
): [flash: KeyFlash | null, show: (key: string) => number] {
  const [flash, setFlash] = useState<KeyFlash | null>(null)
  const lastIdRef = useRef(0)

  const show = useCallback(
    (key: string) => {
      lastIdRef.current += 1
      const id = lastIdRef.current
      setFlash({ key, id })
      later(() => setFlash((f) => (f?.id === id ? null : f)), ms)
      return id
    },
    [later, ms],
  )

  return [flash, show]
}
