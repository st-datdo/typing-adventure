import { describe, it, expect } from 'vitest'
import {
  DICTATION_HINT_POINTS,
  DICTATION_MAX_WORDS,
  DICTATION_REPLAYS,
  DICTATION_ROUND_SIZE,
  DICTATION_WORD_POINTS,
  createDictation,
  dictationBackspace,
  dictationHint,
  dictationReplay,
  dictationSubmit,
  dictationType,
  getDictationResult,
  getDictationSlots,
  getDictationWord,
  parseDictationWords,
} from '../dictation'
import type { DictationState } from '../dictation'
import { KID_PICTURE_WORDS, pictureStars } from '../picture-game'
import { normalizeChildProgress } from '../child-progress'

const rng = () => 0.5

function typeAll(state: DictationState, text: string): DictationState {
  let s = state
  for (const ch of text) s = dictationType(s, ch)
  return s
}

function submit(state: DictationState): DictationState {
  return dictationSubmit(state).state
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'

describe('parseDictationWords', () => {
  it('DC-01 splits, lowercases, trims punctuation, drops non a-z and duplicates', () => {
    expect(parseDictationWords('Cat, dog\nCAT  sun! cá x2y')).toEqual(['cat', 'dog', 'sun'])
  })

  it('DC-01 splits on semicolons and trims punctuation at both ends', () => {
    expect(parseDictationWords("'apple'; (pear).\tKite;;")).toEqual(['apple', 'pear', 'kite'])
  })

  it('DC-01 drops words with letters outside a-z instead of mangling them', () => {
    expect(parseDictationWords('cá mèo dog')).toEqual(['dog'])
  })

  it('DC-01 drops words longer than 20 letters', () => {
    expect(parseDictationWords(`${'a'.repeat(21)} ${'b'.repeat(20)}`)).toEqual(['b'.repeat(20)])
  })

  it('DC-01 keeps at most DICTATION_MAX_WORDS (30) in input order', () => {
    const words = Array.from(
      { length: 40 },
      (_, i) => `w${LETTERS[i % 26]}${LETTERS[Math.floor(i / 26)]}`,
    )
    expect(DICTATION_MAX_WORDS).toBe(30)
    expect(parseDictationWords(words.join(' '))).toEqual(words.slice(0, 30))
  })

  it('DC-01 returns an empty list for blank text', () => {
    expect(parseDictationWords('  \n , ; ')).toEqual([])
  })
})

describe('typing and slots', () => {
  it('DC-02 shows one empty slot per letter before typing', () => {
    const s = createDictation(rng, ['school'])
    expect(getDictationWord(s)).toBe('school')
    expect(getDictationSlots(s)).toEqual([null, null, null, null, null, null])
  })

  it('DC-02 slots show only typed letters, never the answer', () => {
    const s = typeAll(createDictation(rng, ['cat']), 'x')
    expect(s.typed).toBe('x')
    expect(getDictationSlots(s)).toEqual(['x', null, null])
  })

  it('DC-02 lowercases a-z and ignores other characters', () => {
    let s = createDictation(rng, ['cat'])
    s = dictationType(s, 'C')
    s = dictationType(s, '1')
    s = dictationType(s, ' ')
    s = dictationType(s, 'é')
    s = dictationType(s, 'ab')
    expect(s.typed).toBe('c')
    expect(getDictationSlots(s)).toEqual(['c', null, null])
  })

  it('DC-02 ignores letters beyond the word length', () => {
    const s = typeAll(createDictation(rng, ['cat']), 'cxyz')
    expect(s.typed).toBe('cxy')
    expect(getDictationSlots(s)).toEqual(['c', 'x', 'y'])
  })

  it('DC-02 backspace removes the last typed letter and stops at empty', () => {
    let s = typeAll(createDictation(rng, ['cat']), 'ca')
    s = dictationBackspace(s)
    expect(s.typed).toBe('c')
    s = dictationBackspace(s)
    s = dictationBackspace(s)
    expect(s.typed).toBe('')
    expect(getDictationSlots(s)).toEqual([null, null, null])
  })
})

describe('dictationReplay', () => {
  it('DC-03 allows DICTATION_REPLAYS (3) replays per word', () => {
    expect(DICTATION_REPLAYS).toBe(3)
    let s = createDictation(rng, ['cat', 'dog'])
    expect(s.replaysLeft).toBe(3)
    const left: number[] = []
    for (let i = 0; i < 3; i++) {
      const r = dictationReplay(s)
      expect(r.allowed).toBe(true)
      s = r.state
      left.push(s.replaysLeft)
    }
    expect(left).toEqual([2, 1, 0])
  })

  it('DC-03 refuses a replay at 0 and keeps the state', () => {
    let s = createDictation(rng, ['cat'])
    for (let i = 0; i < 3; i++) s = dictationReplay(s).state
    const r = dictationReplay(s)
    expect(r.allowed).toBe(false)
    expect(r.state).toEqual(s)
  })

  it('DC-03 resets replays to 3 on the next word', () => {
    let s = createDictation(rng, ['cat', 'dog'])
    s = dictationReplay(dictationReplay(s).state).state
    s = submit(typeAll(s, 'zz'))
    expect(s.wordIndex).toBe(1)
    expect(s.replaysLeft).toBe(3)
  })
})

describe('dictationHint', () => {
  it('DC-04 reveals the first letter and marks the word hinted', () => {
    const s = dictationHint(createDictation(rng, ['cat']))
    expect(s.typed).toBe('c')
    expect(s.hinted).toBe(true)
    expect(getDictationSlots(s)).toEqual(['c', null, null])
  })

  it('DC-04 replaces what was typed with the first letter', () => {
    const s = dictationHint(typeAll(createDictation(rng, ['cat']), 'xy'))
    expect(s.typed).toBe('c')
    expect(s.hinted).toBe(true)
  })

  it('DC-04 a second hint changes nothing', () => {
    const s = typeAll(dictationHint(createDictation(rng, ['cat'])), 'a')
    expect(dictationHint(s)).toEqual(s)
  })

  it('DC-04 backspace cannot remove the hinted letter', () => {
    let s = typeAll(dictationHint(createDictation(rng, ['cat'])), 'a')
    s = dictationBackspace(s)
    expect(s.typed).toBe('c')
    s = dictationBackspace(s)
    expect(s.typed).toBe('c')
  })

  it('DC-04 a correct hinted word earns DICTATION_HINT_POINTS (5) instead of DICTATION_WORD_POINTS (10)', () => {
    expect(DICTATION_WORD_POINTS).toBe(10)
    expect(DICTATION_HINT_POINTS).toBe(5)
    const plain = submit(typeAll(createDictation(rng, ['cat']), 'cat'))
    const hinted = submit(typeAll(dictationHint(createDictation(rng, ['cat'])), 'at'))
    expect(getDictationResult(plain).score).toBe(10)
    expect(getDictationResult(hinted).score).toBe(5)
  })
})

describe('dictationSubmit', () => {
  it('DC-05 ignores an empty answer', () => {
    const s = createDictation(rng, ['cat', 'dog'])
    const r = dictationSubmit(s)
    expect(r.answer).toBeNull()
    expect(r.state).toEqual(s)
  })

  it('DC-05 records a wrong answer and moves to the next word', () => {
    const s = createDictation(rng, ['cat', 'dog'])
    const first = getDictationWord(s) as string
    const wrong = first === 'cat' ? 'cxt' : 'dxg'
    const r = dictationSubmit(typeAll(dictationReplay(s).state, wrong))
    expect(r.answer).toEqual({ word: first, typed: wrong, correct: false, hinted: false })
    expect(r.state.answers).toEqual([r.answer])
    expect(r.state.wordIndex).toBe(1)
    expect(r.state.typed).toBe('')
    expect(r.state.hinted).toBe(false)
    expect(r.state.finished).toBe(false)
    expect(getDictationWord(r.state)).not.toBe(first)
  })

  it('DC-05 marks an exact answer correct and keeps the hint flag', () => {
    const s = createDictation(rng, ['cat'])
    const r = dictationSubmit(typeAll(dictationHint(s), 'at'))
    expect(r.answer).toEqual({ word: 'cat', typed: 'cat', correct: true, hinted: true })
  })

  it('DC-05 finishes after the last word', () => {
    let s = createDictation(rng, ['cat', 'dog'])
    s = submit(typeAll(s, getDictationWord(s) as string))
    expect(s.finished).toBe(false)
    s = submit(typeAll(s, 'zz'))
    expect(s.finished).toBe(true)
    expect(s.answers).toHaveLength(2)
    expect(getDictationWord(s)).toBeNull()
  })

  it('DC-05 a custom round holds each listed word exactly once', () => {
    const list = ['cat', 'dog', 'school', 'friend', 'yellow']
    const s = createDictation(Math.random, list)
    expect([...s.words].sort()).toEqual([...list].sort())
    expect(s.wordIndex).toBe(0)
    expect(s.typed).toBe('')
    expect(s.answers).toEqual([])
    expect(s.finished).toBe(false)
  })

  it('DC-05 the default round takes DICTATION_ROUND_SIZE unique picture words', () => {
    const pool = KID_PICTURE_WORDS.map((w) => w.word)
    const s = createDictation(rng)
    expect(DICTATION_ROUND_SIZE).toBe(8)
    expect(s.words).toHaveLength(8)
    expect(new Set(s.words).size).toBe(8)
    for (const w of s.words) expect(pool).toContain(w)
  })
})

describe('getDictationResult', () => {
  const plan: Record<string, { hint: boolean; type: string }> = {
    cat: { hint: false, type: 'cat' },
    dog: { hint: false, type: 'dug' },
    fish: { hint: true, type: 'ish' },
    sun: { hint: false, type: 's' },
  }

  function play(): DictationState {
    let s = createDictation(rng, Object.keys(plan))
    while (!s.finished) {
      const step = plan[getDictationWord(s) as string]
      if (step.hint) s = dictationHint(s)
      s = submit(typeAll(s, step.type))
    }
    return s
  }

  it('DC-06 counts correct words, score and per-character accuracy', () => {
    const r = getDictationResult(play())
    expect(r.correct).toBe(2)
    expect(r.total).toBe(4)
    expect(r.score).toBe(DICTATION_WORD_POINTS + DICTATION_HINT_POINTS)
    expect(r.charAccuracy).toBe(Math.round((100 * (3 + 2 + 4 + 1)) / (3 + 3 + 4 + 3)))
  })

  it('DC-06 stars follow pictureStars(correct, total)', () => {
    const r = getDictationResult(play())
    expect(r.stars).toBe(pictureStars(2, 4))
    const perfect = (() => {
      let s = createDictation(rng, ['cat', 'dog'])
      while (!s.finished) s = submit(typeAll(s, getDictationWord(s) as string))
      return s
    })()
    expect(getDictationResult(perfect).stars).toBe(3)
    expect(getDictationResult(perfect).charAccuracy).toBe(100)
  })

  it('DC-06 lists wrong answers in play order with what was typed', () => {
    const s = play()
    const r = getDictationResult(s)
    expect(r.mistakes).toEqual(s.answers.filter((a) => !a.correct))
    expect(r.mistakes.map((m) => m.word).sort()).toEqual(['dog', 'sun'])
    expect(r.mistakes.find((m) => m.word === 'dog')?.typed).toBe('dug')
    expect(r.mistakes.find((m) => m.word === 'sun')?.typed).toBe('s')
  })

  it('DC-06 normalizeChildProgress keeps dictation stars and plays', () => {
    const out = normalizeChildProgress({
      games: { best: { dictation: 3, chess: 2 }, plays: { dictation: 5 } },
    })
    expect(out.games).toEqual({ best: { dictation: 3 }, plays: { dictation: 5 } })
  })
})
