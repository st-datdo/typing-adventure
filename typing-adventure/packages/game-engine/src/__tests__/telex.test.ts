import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GameState } from '../types'

const loadTelex = () => import('../telex')
const loadWords = () => import('../words')
const loadEngine = () => import('../engine')

const IDS = ['telex-letters', 'telex-tones', 'telex-words']
const FIRST = 13
const TONES = /[\u0300\u0301\u0303\u0309\u0323]/
const MARKS = /[\u0302\u0306\u031b]|đ/

beforeEach(() => {
  vi.resetModules()
})

describe('toTelexKeys', () => {
  it.each([
    ['â', 'aa'],
    ['ă', 'aw'],
    ['ê', 'ee'],
    ['ô', 'oo'],
    ['ơ', 'ow'],
    ['ư', 'uw'],
    ['đ', 'dd'],
    ['á', 'as'],
    ['à', 'af'],
    ['ả', 'ar'],
    ['ã', 'ax'],
    ['ạ', 'aj'],
    ['tiếng', 'tieengs'],
    ['việt', 'vieetj'],
    ['đường', 'dduwowngf'],
    ['mèo', 'meof'],
    ['thuở', 'thuowr'],
    ['ngỗng', 'ngoongx'],
    ['tiếng việt', 'tieengs vieetj'],
    ['Đỏ', 'ddor'],
    ['ba', 'ba'],
    ['', ''],
  ])('TLX-01 %s is typed %s in NFC and NFD', async (word, keys) => {
    const { toTelexKeys } = await loadTelex()
    expect(toTelexKeys(word.normalize('NFC'))).toBe(keys)
    expect(toTelexKeys(word.normalize('NFD'))).toBe(keys)
  })
})

describe('Telex lessons', () => {
  const load = async () => (await loadWords()).LESSONS.slice(FIRST)
  const nfd = (words: string[] = []) => words.map((w) => w.normalize('NFD'))

  it('TLX-02 are the last three lessons', async () => {
    expect((await load()).map((l) => l.id)).toEqual(IDS)
  })

  it('TLX-02 have at least 12 distinct lowercase syllables with distinct keys', async () => {
    const { toTelexKeys } = await loadTelex()
    for (const { id, telexWords = [], drills = [] } of await load()) {
      expect(telexWords.length, id).toBeGreaterThanOrEqual(12)
      expect(new Set(telexWords).size, id).toBe(telexWords.length)
      expect(new Set(drills).size, id).toBe(drills.length)
      expect(drills, id).toEqual(telexWords.map(toTelexKeys))
      for (const word of telexWords) {
        expect(word).toMatch(/^\p{Ll}+$/u)
        expect(word).toBe(word.normalize('NFC'))
      }
    }
  })

  it('TLX-02 lesson 1 covers the 7 marked letters without tones', async () => {
    const words = (await load())[0].telexWords!
    for (const ch of 'âăêôơưđ') expect(words.join(''), ch).toContain(ch)
    for (const w of nfd(words)) {
      expect(w).toMatch(MARKS)
      expect(w).not.toMatch(TONES)
    }
  })

  it('TLX-02 lesson 2 covers the 5 tones on plain vowels', async () => {
    const words = nfd((await load())[1].telexWords)
    for (const tone of '\u0300\u0301\u0303\u0309\u0323') {
      expect(words.some((w) => w.includes(tone))).toBe(true)
    }
    for (const w of words) {
      expect(w).toMatch(TONES)
      expect(w).not.toMatch(MARKS)
    }
  })

  it('TLX-02 lesson 3 words each have a marked letter and a tone', async () => {
    for (const w of nfd((await load())[2].telexWords)) {
      expect(w).toMatch(MARKS)
      expect(w).toMatch(TONES)
    }
  })

  it('TLX-02 rules agree with toTelexKeys', async () => {
    const { toTelexKeys } = await loadTelex()
    const [letters, tones, words] = await load()
    expect(letters.telexRules?.map((r) => r.result).join('')).toBe('âăêôơưđ')
    expect(tones.telexRules?.map((r) => r.result).join('')).toBe('áàảãạ')
    expect(words.telexRules).toBeUndefined()
    for (const { keys, result } of [...letters.telexRules!, ...tones.telexRules!]) {
      expect(toTelexKeys(result)).toBe(keys)
    }
  })

  it('TLX-02 generate only a-z and spaces', async () => {
    const { createInitialState } = await loadEngine()
    for (let i = FIRST; i < FIRST + 3; i++) {
      const { text } = createInitialState('lesson', 'easy', 30, i)
      expect(text).toMatch(/^[a-z]+( [a-z]+){29}$/)
    }
  })
})

describe('getTelexPrompt', () => {
  const stateFor = async (text: string): Promise<GameState> => {
    const { createInitialState, computeWordBoundaries } = await loadEngine()
    return {
      ...createInitialState('lesson', 'easy', 2, FIRST + 2),
      text,
      wordBoundaries: computeWordBoundaries(text),
    }
  }

  it('TLX-03 follows every key of the text and ends with null', async () => {
    const { getTelexPrompt } = await loadWords()
    const { processKeypress } = await loadEngine()
    let state = await stateFor('tieengs vieetj')
    const seen = []
    for (const ch of state.text) {
      seen.push(getTelexPrompt(state))
      state = processKeypress(state, ch).newState
    }
    expect(seen).toEqual([
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((typed) => ({ word: 'tiếng', keys: 'tieengs', typed })),
      ...[0, 1, 2, 3, 4, 5].map((typed) => ({ word: 'việt', keys: 'vieetj', typed })),
    ])
    expect(state.isFinished).toBe(true)
    expect(getTelexPrompt(state)).toBeNull()
  })

  it('TLX-03 is null outside Telex lessons', async () => {
    const { getTelexPrompt } = await loadWords()
    const { createInitialState } = await loadEngine()
    for (let i = 0; i < FIRST; i++) {
      expect(getTelexPrompt(createInitialState('lesson', 'easy', 5, i))).toBeNull()
    }
    expect(getTelexPrompt(createInitialState('lesson', 'easy', 5, 99))).toBeNull()
    expect(getTelexPrompt({ ...(await stateFor('tieengs')), gameMode: 'classic' })).toBeNull()
  })

  it('TLX-03 still shows the lesson words when a word pack is selected', async () => {
    const { getTelexPrompt, LESSONS } = await loadWords()
    const { createInitialState } = await loadEngine()
    const { telexWords, drills } = LESSONS[FIRST]
    const state = createInitialState('lesson', 'easy', 3, FIRST, 60, ['zebra', 'yogurt', 'violin'])
    const keys = state.text.split(' ')[0]
    expect(drills).toContain(keys)
    expect(getTelexPrompt(state)).toEqual({
      word: telexWords![drills!.indexOf(keys)],
      keys,
      typed: 0,
    })
  })

  it('TLX-03 is null when the text has a word outside the lesson', async () => {
    const { getTelexPrompt } = await loadWords()
    expect(getTelexPrompt(await stateFor('tieengs zebra'))).toBeNull()
  })
})
