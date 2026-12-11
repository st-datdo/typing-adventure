import type { AgeGroup, GameState, Level } from './types'
import { AGE_PROFILES } from './age'
import { computeWordBoundaries, CHALLENGE_LIVES } from './engine'

export type TestTier = 'bronze' | 'silver' | 'gold'

export interface TypingTestScore {
  netWpm: number
  accuracy: number
  correct: number
  errors: number
  seconds: number
}

export interface TypingTestBest {
  tier: TestTier
  netWpm: number
  accuracy: number
  date: string
}

export type TypingTestBests = Partial<Record<Level, TypingTestBest>>

export interface TypingTestEntry {
  tier: TestTier | null
  netWpm: number
  accuracy: number
  date: string
}

export const TYPING_TEST_SECONDS = 60
export const TYPING_TEST_MIN_ACCURACY = 90

export const TYPING_TEST_TIERS: Record<Level, Record<TestTier, number>> = {
  easy: { bronze: 10, silver: 15, gold: 20 },
  medium: { bronze: 8, silver: 12, gold: 15 },
  hard: { bronze: 5, silver: 8, gold: 10 },
}

const TIERS_HIGH_FIRST: TestTier[] = ['gold', 'silver', 'bronze']

const TIER_RANK: Record<TestTier, number> = { bronze: 1, silver: 2, gold: 3 }

export const TYPING_TEST_PASSAGES: Record<Level, string> = {
  easy: [
    'the cat sat on a red mat and the dog ran to the sun',
    'a big pig can dig in the mud and my hat is on the bed',
    'a kid can hop and run for fun but the bus is hot so we sit in a van',
    'we fix a box and get a cup of jam for mom and dad',
    'an ant can see an egg in the fog and the jet is up in the sky',
    'ten red pens are in my bag and a pen is on the rug',
    'i can win if i try and i do not stop at all',
    'a fox and a hen sit by the log and a bat can fly at dusk',
    'we get a pet and it is fun to pat it and hug it',
    'at the end of the day we go to bed and we nap',
    'the sun is up and we run to the big red box to get a toy',
    'mom has a mug of hot tea and dad has a bun with jam',
  ].join(' '),
  medium: [
    'happy tigers dance under green trees while a brave knight rides to the beach',
    'every morning the music from a small piano makes the whole house smile',
    'a robot reads stories about magic stones and bright white clouds',
    'the river runs past the train where people bring bread and grapes for lunch',
    'after the storm the plants drink fresh water and the world looks clean again',
    'children dream about space and draw stars on paper with bright colors',
    'a little mouse hides candy in a quiet corner of the kitchen',
    'at night we sing happy songs and count the waves that dance on the beach',
  ].join(' '),
  hard: [
    'the curious astronaut packed chocolate sandwiches and a beautiful notebook before the adventure began',
    'during the expedition she discovered a wonderful landscape full of sunflowers and butterflies',
    'an enormous elephant carried vegetables across the dangerous mountain while a friendly dinosaur played the xylophone',
    'every passenger on the colorful spaceship celebrated with strawberry pancakes and pineapple juice',
    'our teacher explained that knowledge and imagination help us understand the invisible ecosystem around us',
    'the fantastic discovery reminded everyone that education opens doors to wonderful opportunities',
  ].join(' '),
}

export function createTypingTest(level: Level): GameState {
  const text = TYPING_TEST_PASSAGES[level]
  return {
    text,
    currentIndex: 0,
    startTime: null,
    totalKeystrokes: 0,
    correctKeystrokes: 0,
    isFinished: false,
    level,
    soundMode: 'default',
    gameMode: 'timeAttack',
    wordBoundaries: computeWordBoundaries(text),
    combo: 0,
    maxCombo: 0,
    score: 0,
    mistakeMap: {},
    lives: CHALLENGE_LIVES,
    challengeMistakes: 0,
    wordsCompleted: 0,
    timeAttackDuration: TYPING_TEST_SECONDS,
    timeRemaining: TYPING_TEST_SECONDS,
    lessonIndex: 0,
  }
}

export function scoreTypingTest(state: GameState, elapsedSeconds: number): TypingTestScore {
  const correct = state.correctKeystrokes
  const total = state.totalKeystrokes
  const errors = total - correct
  const seconds = Math.max(0, Math.min(elapsedSeconds, TYPING_TEST_SECONDS))
  const netWpm = seconds > 0 ? Math.round(Math.max(0, correct - errors) / 5 / (seconds / 60)) : 0
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0
  return { netWpm, accuracy, correct, errors, seconds }
}

export function getTypingTestTier(level: Level, netWpm: number, accuracy: number): TestTier | null {
  if (accuracy < TYPING_TEST_MIN_ACCURACY) return null
  const thresholds = TYPING_TEST_TIERS[level]
  return TIERS_HIGH_FIRST.find((tier) => netWpm >= thresholds[tier]) ?? null
}

function isBetter(entry: TypingTestBest, current: TypingTestBest | undefined): boolean {
  if (!current) return true
  const diff = TIER_RANK[entry.tier] - TIER_RANK[current.tier]
  return diff > 0 || (diff === 0 && entry.netWpm > current.netWpm)
}

export function recordTypingTestBest(
  bests: TypingTestBests,
  level: Level,
  entry: TypingTestEntry,
): TypingTestBests {
  if (entry.tier === null) return { ...bests }
  const candidate: TypingTestBest = { ...entry, tier: entry.tier }
  if (!isBetter(candidate, bests[level])) return { ...bests }
  return { ...bests, [level]: candidate }
}

export function canTakeTypingTest(age: AgeGroup | null): boolean {
  return age !== null && AGE_PROFILES[age].showSpeedStats
}
