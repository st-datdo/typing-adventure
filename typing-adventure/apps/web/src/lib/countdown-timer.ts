const TICK_MS = 100

export interface CountdownOptions {
  startTime: number
  seconds: number
  onSecond: (secondsLeft: number) => void
  onTimeUp: () => void
}

export function startCountdown({
  startTime,
  seconds,
  onSecond,
  onTimeUp,
}: CountdownOptions): () => void {
  let lastShown: number | null = null

  const tick = () => {
    const left = Math.max(0, seconds - (Date.now() - startTime) / 1000)
    const shown = Math.ceil(left)
    if (shown !== lastShown) {
      lastShown = shown
      onSecond(shown)
    }
    if (left > 0) return
    clearInterval(interval)
    onTimeUp()
  }

  const interval = setInterval(tick, TICK_MS)
  tick()

  return () => clearInterval(interval)
}
