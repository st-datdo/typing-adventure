import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createInitialState } from '@typing-adventure/game-engine'
import type { GameMode, GameState } from '@typing-adventure/game-engine'

type StartTimer = (state: GameState, onTimeUp: () => void) => () => void

const timerPath = join(__dirname, '../time-attack-timer.ts')
const loadTimer = async () => (await import(timerPath)).startTimeAttackTimer as StartTimer

const src = join(__dirname, '../..')
const workspace = join(src, '../../..')

const playing = (mode: GameMode): GameState => ({
  ...createInitialState(mode, 'easy', 5, 0, 60),
  startTime: Date.now(),
})

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (['node_modules', '.next'].includes(entry.name)) return []
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.tsx?$/.test(entry.name) ? [path] : []
  })
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
})

describe('startTimeAttackTimer', () => {
  it.each(['classic', 'lesson', 'challenge'] as const)(
    'AC-02 creates no timer in %s',
    async (mode) => {
      const startTimer = await loadTimer()
      const stop = startTimer(playing(mode), vi.fn())
      expect(vi.getTimerCount()).toBe(0)
      expect(stop).not.toThrow()
    },
  )

  it.each([
    ['not started', { startTime: null }],
    ['finished', { isFinished: true }],
  ])('AC-02 creates no timer when the game is %s', async (_label, override) => {
    const startTimer = await loadTimer()
    startTimer({ ...playing('timeAttack'), ...override }, vi.fn())
    expect(vi.getTimerCount()).toBe(0)
  })

  it('AC-02 creates one timer while playing and clears it on cleanup', async () => {
    const startTimer = await loadTimer()
    const stop = startTimer(playing('timeAttack'), vi.fn())
    expect(vi.getTimerCount()).toBe(1)
    stop()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('AC-03 ends the game exactly once, on time', async () => {
    const startTimer = await loadTimer()
    const onTimeUp = vi.fn()
    startTimer(playing('timeAttack'), onTimeUp)
    vi.advanceTimersByTime(59_900)
    expect(onTimeUp).not.toHaveBeenCalled()
    vi.advanceTimersByTime(300)
    expect(onTimeUp).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(5_000)
    expect(onTimeUp).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('source wiring', () => {
  it('AC-01 useGameEngine delegates its timer to startTimeAttackTimer', () => {
    const hook = readFileSync(join(src, 'hooks/useGameEngine.ts'), 'utf8')
    expect(hook).toContain('startTimeAttackTimer(')
    expect(hook).not.toContain('setInterval')
  })

  it('AC-05 StatsBar shows the clock from getClockSeconds', () => {
    const statsBar = readFileSync(join(src, 'components/game/StatsBar.tsx'), 'utf8')
    expect(statsBar).toContain('formatTime(getClockSeconds(')
  })

  it('AC-06 StatsBar uses calculateLiveStats instead of its own formula', () => {
    const statsBar = readFileSync(join(src, 'components/game/StatsBar.tsx'), 'utf8')
    expect(statsBar).toContain('calculateLiveStats(')
    expect(statsBar).not.toContain('Math.round')
  })

  it.each([
    ['update', 'TimeRemaining'],
    ['get', 'DisplayTime'],
    ['get', 'LiveStats'],
  ])('AC-07 %s%s is gone from the source', (prefix, suffix) => {
    const files = ['apps', 'packages'].flatMap((dir) => sourceFiles(join(workspace, dir)))
    expect(files.length).toBeGreaterThan(0)
    const hits = files.filter((file) => readFileSync(file, 'utf8').includes(prefix + suffix))
    expect(hits).toEqual([])
  })
})
