import { describe, expect, it } from 'vitest'
import { getDailyText, replayDailyRun } from '@typing-adventure/game-engine'
import {
  DAILY_RUN_TIME_MISMATCH,
  DAILY_TICKET_INVALID,
  dailyFailure,
} from '../daily-challenge-errors'
import { createDailyRun, pressDailyKey, type DailyRun } from '../daily-run'

const DAY = '2026-12-11'
const TEXT = getDailyText(DAY)

function play(chars: string[], step = 200, start = 1000.5): DailyRun {
  return chars.reduce((run, k, i) => pressDailyKey(run, k, start + i * step), createDailyRun(DAY))
}

describe('daily run', () => {
  it('DCU-04: starts on the text of the day with an empty log', () => {
    const run = createDailyRun(DAY)
    expect(run.state.text).toBe(TEXT)
    expect(run.keys).toEqual([])
  })

  it('DCU-04: a run with wrong keys replays on the server with the same counts', () => {
    const chars = [...TEXT].flatMap((c, i) => (i === 3 || i === 20 ? ['!', c] : [c]))
    const run = play(chars)
    expect(run.state.isFinished).toBe(true)
    expect(run.keys.map((e) => e.k)).toEqual(chars)
    expect(run.state.correctKeystrokes).toBe(TEXT.length)
    expect(run.state.totalKeystrokes).toBe(TEXT.length + 2)

    const result = replayDailyRun(TEXT, run.keys)
    expect(result).not.toBeNull()
    expect(result!.accuracy).toBe(Math.round((TEXT.length / (TEXT.length + 2)) * 100))
    expect(result!.mistakeMap).toEqual(run.state.mistakeMap)
    expect(result!.maxCombo).toBe(run.state.maxCombo)
    expect(result!.wordCount).toBe(run.state.wordsCompleted)
  })

  it('DCU-04: letters are logged in lower case', () => {
    const run = pressDailyKey(createDailyRun(DAY), TEXT[0].toUpperCase(), 5)
    expect(run.keys).toEqual([{ k: TEXT[0], t: 5 }])
    expect(run.state.currentIndex).toBe(1)
  })

  it('DCU-04: the clock in the log never goes back', () => {
    const run = pressDailyKey(pressDailyKey(createDailyRun(DAY), 'x', 50), 'x', 40)
    expect(run.keys.map((e) => e.t)).toEqual([50, 50])
  })

  it('DCU-04: keys that are not one character or come after the end are ignored', () => {
    const start = createDailyRun(DAY)
    expect(pressDailyKey(start, 'Backspace', 1)).toBe(start)
    expect(pressDailyKey(start, '', 1)).toBe(start)
    const done = play([...TEXT])
    expect(pressDailyKey(done, 'a', 1e9)).toBe(done)
  })
})

describe('daily failure', () => {
  it('DCU-04: only network and server errors can be sent again', () => {
    expect(dailyFailure('Network error')).toBe('retry')
    expect(dailyFailure('Server error (502)')).toBe('retry')
    expect(dailyFailure('Failed to save daily result')).toBe('retry')
    expect(dailyFailure(undefined)).toBe('retry')
    expect(dailyFailure(DAILY_TICKET_INVALID)).toBe('rejected')
    expect(dailyFailure(DAILY_RUN_TIME_MISMATCH)).toBe('rejected')
  })

  it('DCU-05: an existing result is not an error to retry', () => {
    expect(dailyFailure('Already played today')).toBe('played')
  })
})
