import { KID_PICTURE_WORDS, pictureStars } from './picture-game'

export const DICTATION_ROUND_SIZE = 8
export const DICTATION_MAX_WORDS = 30
export const DICTATION_REPLAYS = 3
export const DICTATION_WORD_POINTS = 10
export const DICTATION_HINT_POINTS = 5

const DICTATION_MAX_WORD_LENGTH = 20

export interface DictationAnswer {
  word: string
  typed: string
  correct: boolean
  hinted: boolean
}

export interface DictationState {
  words: string[]
  wordIndex: number
  typed: string
  replaysLeft: number
  hinted: boolean
  answers: DictationAnswer[]
  finished: boolean
}

export interface DictationResult {
  correct: number
  total: number
  score: number
  charAccuracy: number
  stars: 1 | 2 | 3
  mistakes: DictationAnswer[]
}

const EDGE_NON_LETTERS = /^[^\p{L}]+|[^\p{L}]+$/gu
const WORD = /^[a-z]+$/

export function parseDictationWords(text: string): string[] {
  const out: string[] = []
  for (const token of text.toLowerCase().split(/[\s,;]+/)) {
    const word = token.replace(EDGE_NON_LETTERS, '')
    if (!WORD.test(word) || word.length > DICTATION_MAX_WORD_LENGTH || out.includes(word)) continue
    out.push(word)
    if (out.length >= DICTATION_MAX_WORDS) break
  }
  return out
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export function createDictation(
  rng: () => number,
  words?: string[],
  size = DICTATION_ROUND_SIZE,
): DictationState {
  const list =
    words && words.length > 0
      ? shuffle(words, rng)
      : shuffle(
          KID_PICTURE_WORDS.map((w) => w.word),
          rng,
        ).slice(0, Math.max(0, size))
  return {
    words: list,
    wordIndex: 0,
    typed: '',
    replaysLeft: DICTATION_REPLAYS,
    hinted: false,
    answers: [],
    finished: list.length === 0,
  }
}

export function getDictationWord(state: DictationState): string | null {
  if (state.finished) return null
  return state.words[state.wordIndex] ?? null
}

export function getDictationSlots(state: DictationState): (string | null)[] {
  const word = getDictationWord(state)
  if (!word) return []
  return Array.from({ length: word.length }, (_, i) => state.typed[i] ?? null)
}

export function dictationType(state: DictationState, char: string): DictationState {
  const word = getDictationWord(state)
  const ch = char.toLowerCase()
  if (!word || !/^[a-z]$/.test(ch) || state.typed.length >= word.length) return state
  return { ...state, typed: state.typed + ch }
}

export function dictationBackspace(state: DictationState): DictationState {
  const min = state.hinted ? 1 : 0
  if (state.typed.length <= min) return state
  return { ...state, typed: state.typed.slice(0, -1) }
}

export function dictationReplay(state: DictationState): {
  state: DictationState
  allowed: boolean
} {
  if (state.finished || state.replaysLeft <= 0) return { state, allowed: false }
  return { state: { ...state, replaysLeft: state.replaysLeft - 1 }, allowed: true }
}

export function dictationHint(state: DictationState): DictationState {
  const word = getDictationWord(state)
  if (!word || state.hinted) return state
  return { ...state, typed: word[0], hinted: true }
}

export function dictationSubmit(state: DictationState): {
  state: DictationState
  answer: DictationAnswer | null
} {
  const word = getDictationWord(state)
  if (!word || state.typed.length === 0) return { state, answer: null }
  const answer: DictationAnswer = {
    word,
    typed: state.typed,
    correct: state.typed === word,
    hinted: state.hinted,
  }
  const wordIndex = state.wordIndex + 1
  return {
    state: {
      ...state,
      wordIndex,
      typed: '',
      replaysLeft: DICTATION_REPLAYS,
      hinted: false,
      answers: [...state.answers, answer],
      finished: wordIndex >= state.words.length,
    },
    answer,
  }
}

function matchingChars(answer: DictationAnswer): number {
  let n = 0
  for (let i = 0; i < answer.word.length; i++) {
    if (answer.typed[i] === answer.word[i]) n++
  }
  return n
}

export function getDictationResult(state: DictationState): DictationResult {
  let correct = 0
  let score = 0
  let matched = 0
  let letters = 0
  for (const a of state.answers) {
    if (a.correct) {
      correct++
      score += a.hinted ? DICTATION_HINT_POINTS : DICTATION_WORD_POINTS
    }
    matched += matchingChars(a)
    letters += a.word.length
  }
  const total = state.words.length
  return {
    correct,
    total,
    score,
    charAccuracy: letters > 0 ? Math.round((100 * matched) / letters) : 0,
    stars: pictureStars(correct, total),
    mistakes: state.answers.filter((a) => !a.correct),
  }
}
