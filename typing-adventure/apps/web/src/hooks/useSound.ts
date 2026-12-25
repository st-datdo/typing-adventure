'use client'

import { useCallback, useEffect } from 'react'
import { getSharedSound } from '@/lib/audio/shared-engines'
import type { SoundType } from '@/lib/audio/sound-engine'
import { useSettingsStore } from '@/stores/settings-store'

export function useSound() {
  const soundEnabled = useSettingsStore((s) => s.soundEnabled)

  useEffect(() => {
    if (!soundEnabled) return
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    const warm = () => {
      try {
        getSharedSound().prepare()
      } catch {}
    }
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(warm, { timeout: 1500 })
      return () => w.cancelIdleCallback?.(id)
    }
    const id = window.setTimeout(warm, 300)
    return () => window.clearTimeout(id)
  }, [soundEnabled])

  const play = useCallback((type: SoundType) => {
    const engine = getSharedSound()
    if (!engine.enabled) return
    engine.init()
    engine.play(type)
  }, [])

  const playStep = useCallback((step: number) => {
    const engine = getSharedSound()
    if (!engine.enabled) return
    engine.init()
    engine.playStep(step)
  }, [])

  const playCorrect = useCallback(() => play('correct'), [play])
  const playWrong = useCallback(() => play('wrong'), [play])
  const playComplete = useCallback(() => play('complete'), [play])
  const playClick = useCallback(() => play('click'), [play])

  return { play, playStep, playCorrect, playWrong, playComplete, playClick }
}
