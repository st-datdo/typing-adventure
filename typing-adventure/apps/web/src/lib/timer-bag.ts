export type Later = (fn: () => void, ms: number) => void

export interface TimerBag {
  later: Later
  clear: () => void
  size: () => number
}

export function createTimerBag(): TimerBag {
  const pending = new Set<ReturnType<typeof setTimeout>>()

  return {
    later: (fn, ms) => {
      const id = setTimeout(() => {
        pending.delete(id)
        fn()
      }, ms)
      pending.add(id)
    },
    clear: () => {
      pending.forEach((id) => clearTimeout(id))
      pending.clear()
    },
    size: () => pending.size,
  }
}
