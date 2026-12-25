'use client'

import { useEffect, useState } from 'react'
import { createTimerBag, type Later } from '@/lib/timer-bag'

export function useTimers(): Later {
  const [bag] = useState(createTimerBag)

  useEffect(() => () => bag.clear(), [bag])

  return bag.later
}
