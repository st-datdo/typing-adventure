import { describe, expect, it } from 'vitest'
import {
  ERROR_MODES,
  calculateResult,
  computeWordBoundaries,
  createStateFromCustomText,
  processBackspace,
  processKeypress,
} from '../engine'
import type { GameState } from '../types'

const make = (text: string, overrides: Partial<GameState> = {}): GameState => ({
  ...createStateFromCustomText(text, 'easy'),
  ...overrides,
})

const type = (state: GameState, keys: string): GameState =>
  [...keys].reduce((s, key) => processKeypress(s, key).newState, state)

const completedWords = (state: GameState, keys: string): (string | null)[] => {
  let current = state
  return [...keys].map((key) => {
    const { newState, completedWord } = processKeypress(current, key)
    current = newState
    return completedWord
  })
}

describe('wordsCompleted', () => {
  it('AC-01 counts each word of a finished text once', () => {
    const state = type(make('cat dog sun'), 'cat dog sun')

    expect(state.isFinished).toBe(true)
    expect(state.wordsCompleted).toBe(3)
  })

  it('AC-01 does not count the word again on the space after it', () => {
    const afterWord = type(make('cat dog sun'), 'cat')
    const space = processKeypress(afterWord, ' ')

    expect(afterWord.wordsCompleted).toBe(1)
    expect(space.isCorrect).toBe(true)
    expect(space.completedWord).toBeNull()
    expect(space.newState.wordsCompleted).toBe(1)
  })

  it('AC-02 reports each word once, on its last letter', () => {
    const reported = completedWords(make('cat dog sun'), 'cat dog sun')

    expect(reported.filter((word) => word !== null)).toEqual(['cat', 'dog', 'sun'])
    expect([reported[2], reported[6], reported[10]]).toEqual(['cat', 'dog', 'sun'])
  })

  it('ignores the empty word between two spaces', () => {
    const text = 'cat  dog'
    const state = make('', { text, wordBoundaries: computeWordBoundaries(text) })

    expect(completedWords(state, text).filter((word) => word !== null)).toEqual(['cat', 'dog'])
    expect(type(state, text).wordsCompleted).toBe(2)
  })
})

describe('wordCount of the result', () => {
  const text = Array.from({ length: 30 }, () => 'cat').join(' ')
  const timeAttack = make(text, {
    gameMode: 'timeAttack',
    timeAttackDuration: 60,
    timeRemaining: 60,
  })

  it.each([
    ['nothing typed', '', 0],
    ['two words typed', 'cat cat', 2],
    ['stopped inside the third word', 'cat cat ca', 2],
  ])('AC-03 timeAttack with %s', (_, keys, expected) => {
    expect(timeAttack.wordBoundaries).toHaveLength(30)
    expect(calculateResult(type(timeAttack, keys), 60).wordCount).toBe(expected)
  })

  it.each(ERROR_MODES)('AC-04 classic %s without mistakes equals the text length', (errorMode) => {
    const state = type(make('cat dog sun', { errorMode }), 'cat dog sun')

    expect(state.isFinished).toBe(true)
    expect(calculateResult(state, 10).wordCount).toBe(3)
  })

  it.each(
    ERROR_MODES.flatMap((errorMode) => [
      { errorMode, before: 'ca', rest: ' dog sun' },
      { errorMode, before: 'cat dog su', rest: '' },
    ]),
  )(
    'AC-04 classic $errorMode with a wrong last letter after "$before" equals the text length',
    ({ errorMode, before, rest }) => {
      const wrong = processKeypress(type(make('cat dog sun', { errorMode }), before), 'x')
      expect(wrong.isCorrect).toBe(false)
      expect(wrong.completedWord).toBeNull()

      const fixed = errorMode === 'free' ? wrong.newState : processBackspace(wrong.newState)
      const lastLetter = errorMode === 'free' ? '' : 'cat dog sun'[before.length]
      const state = type(fixed, lastLetter + rest)

      expect(state.isFinished).toBe(true)
      expect(state.wordsCompleted).toBe(3)
      expect(calculateResult(state, 10).wordCount).toBe(3)
    },
  )

  it('AC-04 free does not count a word again when the space after it is wrong', () => {
    const state = type(make('cat dog', { errorMode: 'free' }), 'catx')

    expect(state.currentIndex).toBe(4)
    expect(state.wordsCompleted).toBe(1)
  })

  it('AC-04 free does not count a word on a wrong letter before its end', () => {
    expect(type(make('cat dog', { errorMode: 'free' }), 'cx').wordsCompleted).toBe(0)
  })
})

describe('words with pending mistakes', () => {
  it.each(['fix2', 'fix3'] as const)(
    'AC-05 %s counts the word once, only after the mistake is fixed',
    (errorMode) => {
      const pending = type(make('cat dog', { errorMode }), 'cxt')
      expect(pending.currentIndex).toBe(3)
      expect(pending.wordsCompleted).toBe(0)

      const cleared = processBackspace(processBackspace(pending))
      expect(cleared.currentIndex).toBe(1)
      expect(cleared.wrongIndices).toEqual([])
      expect(cleared.wordsCompleted).toBe(0)

      const fixed = type(cleared, 'at')
      expect(fixed.wordsCompleted).toBe(1)
      expect(type(fixed, ' ').wordsCompleted).toBe(1)
    },
  )

  it.each(['fix1', 'fix2', 'fix3'] as const)(
    'AC-05 %s does not count a wrong last letter until it is retyped',
    (errorMode) => {
      const pending = type(make('cat dog', { errorMode }), 'cax')
      expect(pending.wordsCompleted).toBe(0)

      expect(type(processBackspace(pending), 't').wordsCompleted).toBe(1)
    },
  )

  it('AC-05 fix2 keeps a counted word counted once when the space after it is fixed', () => {
    const pending = type(make('cat dog', { errorMode: 'fix2' }), 'catxd')
    expect(pending.wordsCompleted).toBe(1)

    const state = type(processBackspace(processBackspace(pending)), ' dog')
    expect(state.isFinished).toBe(true)
    expect(state.wordsCompleted).toBe(2)
  })
})
