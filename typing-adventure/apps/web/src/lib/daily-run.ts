import {
  createStateFromCustomText,
  getDailyText,
  processKeypress,
  type DailyKeyEvent,
  type GameState,
} from '@typing-adventure/game-engine'

export interface DailyRun {
  state: GameState
  keys: DailyKeyEvent[]
}

export function createDailyRun(dayKey: string): DailyRun {
  return { state: createStateFromCustomText(getDailyText(dayKey), 'medium'), keys: [] }
}

export function pressDailyKey(run: DailyRun, char: string, at: number): DailyRun {
  const k = char.toLowerCase()
  if (run.state.isFinished || k.length !== 1) return run
  const last = run.keys[run.keys.length - 1]
  const t = last ? Math.max(last.t, at) : at
  return {
    state: processKeypress(run.state, k).newState,
    keys: [...run.keys, { k, t }],
  }
}
