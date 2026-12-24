export interface DebouncedPatch<T extends object> {
  push: (patch: Partial<T>) => void
  drop: (key: keyof T) => void
  cancel: () => void
}

export function createDebouncedPatch<T extends object>(
  send: (patch: Partial<T>) => void,
  delayMs: number,
): DebouncedPatch<T> {
  let pending: Partial<T> = {}
  let timer: ReturnType<typeof setTimeout> | undefined

  const isEmpty = () => Object.keys(pending).length === 0

  const cancel = () => {
    clearTimeout(timer)
    timer = undefined
    pending = {}
  }

  const fire = () => {
    if (isEmpty()) return
    const patch = pending
    cancel()
    send(patch)
  }

  return {
    push: (patch) => {
      pending = { ...pending, ...patch }
      clearTimeout(timer)
      timer = setTimeout(fire, delayMs)
    },
    drop: (key) => {
      delete pending[key]
      if (isEmpty()) cancel()
    },
    cancel,
  }
}
