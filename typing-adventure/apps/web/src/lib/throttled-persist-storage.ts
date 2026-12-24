import type { PersistStorage, StorageValue } from 'zustand/middleware'

export type ThrottledPersistStorage<S> = PersistStorage<S> & { flush: () => void }

export function createThrottledPersistStorage<S>(
  base: PersistStorage<S>,
  delayMs: number,
): ThrottledPersistStorage<S> {
  let pending: { name: string; value: StorageValue<S> } | null = null
  let timer: ReturnType<typeof setTimeout> | null = null

  const cancelTimer = () => {
    if (timer !== null) clearTimeout(timer)
    timer = null
  }

  const flush = () => {
    cancelTimer()
    if (pending === null) return
    const { name, value } = pending
    pending = null
    try {
      base.setItem(name, value)
    } catch (error) {
      console.warn(`Could not save ${name}`, error)
    }
  }

  return {
    getItem: (name) => (pending?.name === name ? pending.value : base.getItem(name)),
    setItem: (name, value) => {
      pending = { name, value }
      if (timer === null) timer = setTimeout(flush, delayMs)
    },
    removeItem: (name) => {
      cancelTimer()
      pending = null
      return base.removeItem(name)
    },
    flush,
  }
}
