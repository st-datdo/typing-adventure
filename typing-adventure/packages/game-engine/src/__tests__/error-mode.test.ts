import { describe, it, expect } from 'vitest'
import {
  createStateFromCustomText,
  processKeypress,
  processBackspace,
  needsBackspace,
} from '../engine'
import type { ErrorMode, GameState } from '../types'

const make = (mode: ErrorMode | undefined, text = 'ab cd'): GameState =>
  ({ ...createStateFromCustomText(text, 'easy'), errorMode: mode }) as GameState

const type = (s: GameState, keys: string): GameState =>
  keys.split('').reduce((st, k) => processKeypress(st, k).newState, s)

const wrong = (s: GameState) => s.wrongIndices ?? []

describe('error mode block', () => {
  it.each([['block' as const], [undefined]])(
    'EM-01 %s keeps the cursor on a wrong key and counts the keystroke',
    (mode) => {
      const s = type(make(mode), 'a')
      const r = processKeypress(s, 'x')
      expect(r.isCorrect).toBe(false)
      expect(r.newState.currentIndex).toBe(1)
      expect(r.newState.totalKeystrokes).toBe(2)
      expect(r.newState.combo).toBe(0)
      expect(r.newState.mistakeMap).toEqual({ b: 1 })
      expect(wrong(r.newState)).toEqual([])
      expect(needsBackspace(r.newState)).toBe(false)
    },
  )

  it('EM-01 block ignores Backspace and returns the same state', () => {
    const s = type(make('block'), 'ax')
    expect(processBackspace(s)).toBe(s)
  })
})

describe('error mode fixN', () => {
  it('EM-02 fix2 advances past the first two wrong keys then blocks', () => {
    const one = type(make('fix2'), 'x')
    expect(one.currentIndex).toBe(1)
    expect(wrong(one)).toEqual([0])
    expect(one.totalKeystrokes).toBe(1)
    expect(one.combo).toBe(0)
    expect(one.mistakeMap).toEqual({ a: 1 })
    expect(needsBackspace(one)).toBe(false)

    const two = type(one, 'y')
    expect(two.currentIndex).toBe(2)
    expect(wrong(two)).toEqual([0, 1])
    expect(needsBackspace(two)).toBe(true)

    const r = processKeypress(two, ' ')
    expect(r.newState).toBe(two)
    expect(r.isCorrect).toBe(false)
    expect(r.newState.totalKeystrokes).toBe(2)
  })

  it.each([
    ['fix1' as const, 1],
    ['fix2' as const, 2],
    ['fix3' as const, 3],
  ])('EM-02 %s stops after %i unfixed mistakes', (mode, n) => {
    const s = type(make(mode, 'abcdef'), 'x'.repeat(n))
    expect(s.currentIndex).toBe(n)
    expect(wrong(s)).toHaveLength(n)
    expect(needsBackspace(s)).toBe(true)
    expect(processKeypress(s, 'z').newState).toBe(s)
  })

  it('EM-03 Backspace removes unfixed mistakes but never scored chars', () => {
    const scored = type(make('fix2'), 'a')
    expect(scored.score).toBeGreaterThan(0)
    const s = type(scored, 'xy')
    expect(s.currentIndex).toBe(3)
    expect(wrong(s)).toEqual([1, 2])

    const b1 = processBackspace(s)
    expect(b1.currentIndex).toBe(2)
    expect(wrong(b1)).toEqual([1])
    expect(needsBackspace(b1)).toBe(false)

    const b2 = processBackspace(b1)
    expect(b2.currentIndex).toBe(1)
    expect(wrong(b2)).toEqual([])

    const b3 = processBackspace(b2)
    expect(b3).toBe(b2)
    expect(b3.currentIndex).toBe(1)
    expect(b3.score).toBe(scored.score)
    expect(b3.totalKeystrokes).toBe(3)

    const r = processKeypress(b3, 'b')
    expect(r.isCorrect).toBe(true)
    expect(r.newState.currentIndex).toBe(2)
    expect(r.newState.score).toBeGreaterThan(scored.score)
  })

  it('EM-03 Backspace also erases chars typed after a mistake', () => {
    const s = type(make('fix3'), 'xb')
    expect(s.currentIndex).toBe(2)
    expect(wrong(s)).toEqual([0])
    const b1 = processBackspace(s)
    expect(b1.currentIndex).toBe(1)
    expect(wrong(b1)).toEqual([0])
    const b2 = processBackspace(b1)
    expect(b2.currentIndex).toBe(0)
    expect(wrong(b2)).toEqual([])
    expect(processBackspace(b2)).toBe(b2)
  })

  it('EM-04 a right key after an unfixed mistake advances without score or combo', () => {
    const s = type(make('fix2', 'abc'), 'x')
    const r = processKeypress(s, 'b')
    expect(r.newState.currentIndex).toBe(2)
    expect(r.newState.totalKeystrokes).toBe(2)
    expect(r.newState.correctKeystrokes).toBe(1)
    expect(r.newState.score).toBe(0)
    expect(r.newState.combo).toBe(0)
    expect(r.newState.maxCombo).toBe(0)
    expect(wrong(r.newState)).toEqual([0])
  })

  it('EM-04 the game does not finish at the end of the text while mistakes remain', () => {
    const end = type(make('fix2', 'abc'), 'xbc')
    expect(end.currentIndex).toBe(3)
    expect(end.isFinished).toBe(false)
    expect(needsBackspace(end)).toBe(true)
    expect(processKeypress(end, 'q').newState).toBe(end)

    const cleared = processBackspace(processBackspace(processBackspace(end)))
    expect(cleared.currentIndex).toBe(0)
    expect(wrong(cleared)).toEqual([])
    const done = type(cleared, 'abc')
    expect(done.isFinished).toBe(true)
    expect(done.score).toBeGreaterThan(0)
    expect(done.totalKeystrokes).toBe(6)
    expect(done.correctKeystrokes).toBe(5)
  })
})

describe('error mode free', () => {
  it('EM-05 free records a mistake, moves on and finishes at the end', () => {
    const one = type(make('free', 'ab'), 'x')
    expect(one.currentIndex).toBe(1)
    expect(wrong(one)).toEqual([0])
    expect(one.totalKeystrokes).toBe(1)
    expect(one.correctKeystrokes).toBe(0)
    expect(one.combo).toBe(0)
    expect(one.isFinished).toBe(false)
    expect(needsBackspace(one)).toBe(false)

    const done = type(one, 'b')
    expect(done.currentIndex).toBe(2)
    expect(done.isFinished).toBe(true)
    expect(wrong(done)).toEqual([0])
  })

  it('EM-05 free never asks for Backspace and ignores it', () => {
    const s = type(make('free', 'abcdef'), 'xyz')
    expect(s.currentIndex).toBe(3)
    expect(needsBackspace(s)).toBe(false)
    expect(processBackspace(s)).toBe(s)
  })
})
