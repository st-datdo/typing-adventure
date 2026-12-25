import type { GameState, Level } from './types'
import { LESSONS, WORDS, pickIndex } from './words'
import { CAMPAIGN_WORDS } from './campaign'
import { computeWordBoundaries, createStateFromText } from './engine'

function normalizeKeys(weakKeys: readonly string[]): string[] {
  return [...new Set(weakKeys.filter((key) => key.length === 1 && key.trim() !== ''))]
}

function without(candidates: string[], previous: string | undefined): string[] {
  return candidates.filter((word) => word !== previous)
}

function pickFresh(candidates: string[], previous: string | undefined, rand: () => number): string {
  const fresh = without(candidates, previous)
  const options = fresh.length > 0 ? fresh : candidates
  return options[pickIndex(rand, options.length)]
}

function digitGroups(key: string, rand: () => number): string[] {
  const length = 2 + pickIndex(rand, 2)
  const position = pickIndex(rand, length)
  return Array.from({ length: 10 ** (length - 1) }, (_, i) => {
    const rest = String(i).padStart(length - 1, '0')
    return rest.slice(0, position) + key + rest.slice(position)
  })
}

function candidatesForKey(
  key: string,
  pool: string[],
  previous: string | undefined,
  rand: () => number,
): string[] {
  if (/[a-z]/.test(key)) return pool.filter((word) => word.includes(key))
  if (/[0-9]/.test(key)) return digitGroups(key, rand)
  if (/[A-Z]/.test(key)) {
    const capitalized = pool
      .filter((word) => word[0] === key.toLowerCase())
      .map((word) => key + word.slice(1))
    const fresh = without(capitalized, previous)
    return fresh.length > 0 ? fresh : pool.map((word) => key + word)
  }
  const drills = new Set(LESSONS.flatMap((lesson) => lesson.drills ?? []))
  const fresh = without(
    [...drills].filter((drill) => drill.includes(key)),
    previous,
  )
  return fresh.length > 0 ? fresh : pool.map((word) => word + key)
}

export function generateWeakKeyWords(
  weakKeys: readonly string[],
  count: number,
  level: Level,
  rand: () => number,
): string[] {
  const keys = normalizeKeys(weakKeys)
  const pool = [...new Set([...WORDS[level], ...CAMPAIGN_WORDS])]
  const words: string[] = []
  for (let i = 0; i < count; i++) {
    const previous = words[i - 1]
    const candidates =
      keys.length === 0
        ? WORDS[level]
        : candidatesForKey(keys[i % keys.length], pool, previous, rand)
    words.push(pickFresh(candidates, previous, rand))
  }
  return words
}

export function createWeakPracticeState(
  weakKeys: readonly string[],
  level: Level,
  wordCount: number,
  rand: () => number,
): GameState {
  const count = Math.max(wordCount, normalizeKeys(weakKeys).length)
  const text = generateWeakKeyWords(weakKeys, count, level, rand).join(' ')
  return {
    ...createStateFromText('', level),
    text,
    wordBoundaries: computeWordBoundaries(text),
    practice: 'weak',
  }
}
