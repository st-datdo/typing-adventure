import type { Level, LessonDef, GameMode, GameState, Keypad, TelexPrompt } from './types'
import { LESSON_PASSAGES } from './passages'
import { TELEX_LESSONS } from './telex'

export const WORDS: Record<Level, string[]> = {
  easy: [
    'cat',
    'dog',
    'sun',
    'hat',
    'big',
    'run',
    'fun',
    'red',
    'top',
    'box',
    'cup',
    'map',
    'pen',
    'bed',
    'hot',
    'sit',
    'let',
    'cut',
    'hop',
    'win',
    'bat',
    'fog',
    'jam',
    'kit',
    'log',
    'mud',
    'net',
    'pig',
    'rug',
    'van',
    'ant',
    'bus',
    'dig',
    'egg',
    'fix',
    'gum',
    'hug',
    'ice',
    'jet',
    'kid',
  ],
  medium: [
    'apple',
    'happy',
    'tiger',
    'robot',
    'music',
    'dance',
    'cloud',
    'dream',
    'light',
    'beach',
    'green',
    'smile',
    'stone',
    'world',
    'train',
    'space',
    'plant',
    'water',
    'bread',
    'house',
    'mouse',
    'heart',
    'river',
    'storm',
    'flame',
    'piano',
    'grape',
    'candy',
    'brave',
    'quest',
    'magic',
    'knight',
  ],
  hard: [
    'butterfly',
    'adventure',
    'elephant',
    'dinosaur',
    'chocolate',
    'beautiful',
    'wonderful',
    'astronaut',
    'celebrate',
    'fantastic',
    'pineapple',
    'strawberry',
    'education',
    'discovery',
    'ecosystem',
    'hamburger',
    'invisible',
    'knowledge',
    'landscape',
    'nightmare',
    'operation',
    'passenger',
    'questions',
    'rectangle',
    'sunflower',
    'telephone',
    'umbrella',
    'vegetable',
    'xylophone',
    'dangerous',
  ],
}

export const LESSONS: LessonDef[] = [
  { id: 'home', name: 'Home Row', chars: 'asdfghjkl' },
  { id: 'top', name: 'Top Row', chars: 'qwertyuiop' },
  { id: 'bottom', name: 'Bottom Row', chars: 'zxcvbnm' },
  { id: 'home-top', name: 'Home + Top', chars: 'asdfghjklqwertyuiop' },
  { id: 'all', name: 'All', chars: 'abcdefghijklmnopqrstuvwxyz' },
  { id: 'numbers-mid', name: 'Numbers 3-8', chars: '345678' },
  { id: 'numbers-edge', name: 'Numbers 1 2 9 0', chars: '1290' },
  {
    id: 'symbols-basic',
    name: 'Symbols',
    chars: ";'/-=,.",
    drills: [
      "it's",
      "let's",
      "don't",
      "o'clock",
      'a;b',
      'yes/no',
      'and/or',
      'x-ray',
      'e-mail',
      'a=b',
      'hi,',
      'end.',
    ],
  },
  {
    id: 'symbols-shift',
    name: 'Shift Symbols',
    chars: ':"?+@!',
    drills: ['why?', 'who?', 'yes!', 'wow!', 'go!', '"hi"', 'a+b', 'me@home', 'note:', 'what?!'],
  },
  {
    id: 'numbers-real',
    name: 'Numbers in Real Life',
    chars: '0123456789+-=/:',
    drills: [
      '12+7=19',
      '3+4=7',
      '10-6=4',
      '9-2=7',
      '5+5=10',
      '0912-345-678',
      '0903-111-222',
      '25/12/2026',
      '01/06/2026',
      '7:30',
      '12:45',
    ],
  },
  { id: 'numpad-digits', name: 'Numpad', chars: '0123456789', keypad: 'numpad' },
  {
    id: 'numpad-math',
    name: 'Numpad Math',
    chars: '0123456789+-*/.',
    keypad: 'numpad',
    drills: ['12+7', '9*3', '8/2', '10-4', '1.5+2', '3.14', '45-15', '6*7', '100/4', '0.5*2'],
  },
  {
    id: 'passage',
    name: 'Short Passage',
    chars: 'abcdefghijklmnopqrstuvwxyz,.',
    passages: LESSON_PASSAGES,
  },
  ...TELEX_LESSONS,
]

const LETTERS_ONLY = /^[a-z]+$/

export function pickIndex(rand: () => number, length: number): number {
  return Math.min(Math.floor(rand() * length), length - 1)
}

export function generateLessonItems(
  lesson: LessonDef,
  count: number,
  rand: () => number = Math.random,
): string[] {
  const passages = lesson.passages
  if (passages && passages.length > 0) {
    return passages[pickIndex(rand, passages.length)].split(' ')
  }
  const drills = lesson.drills
  if (drills && drills.length > 0) {
    return Array.from({ length: count }, () => drills[pickIndex(rand, drills.length)])
  }
  if (LETTERS_ONLY.test(lesson.chars)) {
    return generateLessonWords(lesson.chars, count)
  }
  return Array.from({ length: count }, () => {
    const len = 2 + pickIndex(rand, 3)
    let item = ''
    for (let i = 0; i < len; i++) {
      item += lesson.chars[pickIndex(rand, lesson.chars.length)]
    }
    return item
  })
}

export function getLessonKeypad(gameMode: GameMode, lessonIndex: number): Keypad {
  if (gameMode !== 'lesson') return 'main'
  return (LESSONS[lessonIndex] ?? LESSONS[0]).keypad ?? 'main'
}

export function getTelexPrompt(state: GameState): TelexPrompt | null {
  if (state.gameMode !== 'lesson') return null
  const { telexWords, drills } = LESSONS[state.lessonIndex] ?? LESSONS[0]
  if (!telexWords || !drills) return null
  if (!state.wordBoundaries.every((b) => drills.includes(b.word))) return null
  if (state.currentIndex >= state.text.length) return null
  const current = state.wordBoundaries.find((b) => state.currentIndex <= b.endIndex)
  if (!current) return null
  return {
    word: telexWords[drills.indexOf(current.word)],
    keys: current.word,
    typed: state.currentIndex - current.startIndex,
  }
}

export function pickWords(level: Level, count: number): string {
  const pool = WORDS[level]
  return pickWordsFromPool(pool, count)
}

export function pickWordsFromPool(pool: string[], count: number): string {
  const picked: string[] = []
  const used = new Set<number>()
  while (picked.length < count) {
    const idx = Math.floor(Math.random() * pool.length)
    if (!used.has(idx)) {
      used.add(idx)
      picked.push(pool[idx])
    }
    if (used.size >= pool.length) break
  }
  return picked.join(' ')
}

export function generateLessonWords(chars: string, count: number): string[] {
  const charArr = chars.split('')
  const allWords = [...WORDS.easy, ...WORDS.medium, ...WORDS.hard]
  const matching = allWords.filter((w) => [...w].every((ch) => charArr.includes(ch)))
  const picked: string[] = []
  const used = new Set<number>()
  const pool = matching.length >= count ? matching : matching.length > 0 ? matching : allWords
  while (picked.length < count && used.size < pool.length) {
    const idx = Math.floor(Math.random() * pool.length)
    if (!used.has(idx)) {
      used.add(idx)
      picked.push(pool[idx])
    }
  }
  while (picked.length < count) {
    const len = 3 + Math.floor(Math.random() * 4)
    let word = ''
    for (let i = 0; i < len; i++) {
      word += charArr[Math.floor(Math.random() * charArr.length)]
    }
    picked.push(word)
  }
  return picked
}

export function generateChallengeWords(count: number): string[] {
  const all = [...WORDS.easy, ...WORDS.medium, ...WORDS.hard]
  const sorted = [...all].sort((a, b) => a.length - b.length)
  const picked: string[] = []
  for (let i = 0; i < count; i++) {
    const progress = i / count
    const rangeStart = Math.floor(progress * sorted.length * 0.5)
    const rangeEnd = Math.min(rangeStart + Math.ceil(sorted.length * 0.3), sorted.length)
    const idx = rangeStart + Math.floor(Math.random() * (rangeEnd - rangeStart))
    picked.push(sorted[Math.min(idx, sorted.length - 1)])
  }
  return picked
}
