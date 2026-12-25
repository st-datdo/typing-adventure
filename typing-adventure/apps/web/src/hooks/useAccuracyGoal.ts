'use client'

import { useEffect, useRef } from 'react'
import { MIN_ACCURACY_DEFAULT } from '@typing-adventure/game-engine'
import { getAccuracyGoal } from '@/lib/api/classrooms'
import { useAccuracyGoalStore } from '@/stores/accuracy-goal-store'

export function useAccuracyGoal(userId: string | null, introOpen: boolean): number {
  const minAccuracy = useAccuracyGoalStore((s) => s.minAccuracy)
  const loadRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    const { setMinAccuracy } = useAccuracyGoalStore.getState()
    if (!userId) {
      setMinAccuracy(MIN_ACCURACY_DEFAULT)
      return
    }
    let active = true
    const load = () => {
      void getAccuracyGoal().then((res) => {
        if (active && res.success && res.data) setMinAccuracy(res.data.minAccuracy)
      })
    }
    loadRef.current = load
    load()
    return () => {
      active = false
      loadRef.current = null
    }
  }, [userId])

  useEffect(() => {
    if (introOpen) loadRef.current?.()
  }, [introOpen])

  return minAccuracy
}
