import { calculateCharScore } from './scoring'
import { WORDS } from './words'

export interface Meteor {
  id: number
  word: string
  typed: number
  x: number
  y: number
  speed: number
}

export interface MeteorGameState {
  letters: string[]
  meteors: Meteor[]
  lockedId: number | null
  wave: number
  spawnedInWave: number
  lives: number
  destroyed: number
  misses: number
  combo: number
  maxCombo: number
  score: number
  nextId: number
  spawnInMs: number
  elapsedMs: number
  finished: boolean
  won: boolean
}

export type MeteorHit = 'lock' | 'hit' | 'destroy' | 'miss'

export const METEOR_LIVES = 3
export const METEOR_WAVES = 5
export const METEOR_SPAWN_MS = 2600
export const METEOR_MIN_SPAWN_MS = 1400
export const METEOR_WAVE_PAUSE_MS = 2000
export const METEOR_MAX_ON_SCREEN = 4
const MIN_REAL_WORDS = 4
const X_MIN = 0.12
const X_MAX = 0.88
const MIN_GAP_X = 0.2
const TOP_ZONE_Y = 0.25
const SPAWN_TRIES = 6

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('')
const ALL_WORDS = [...new Set([...WORDS.easy, ...WORDS.medium, ...WORDS.hard])]

export function meteorSpeed(wave: number): number {
  return 0.045 + 0.012 * (wave - 1)
}

export function meteorWaveSize(wave: number): number {
  return 3 + wave
}

export function meteorMaxLength(wave: number): number {
  return Math.min(10, 1 + 2 * wave)
}

function meteorMinLength(wave: number): number {
  return Math.max(1, meteorMaxLength(wave) - 4)
}

function meteorSpawnMs(wave: number): number {
  return Math.max(METEOR_MIN_SPAWN_MS, METEOR_SPAWN_MS - 250 * (wave - 1))
}

function pick<T>(items: T[], rng: () => number): T {
  return items[Math.min(items.length - 1, Math.floor(rng() * items.length))]
}

function synthesize(letters: string[], wave: number, fresh: string[], rng: () => number): string {
  const min = Math.min(3, meteorMaxLength(wave))
  const max = meteorMaxLength(wave)
  const length = min + Math.floor(rng() * (max - min + 1))
  let word = pick(fresh.length > 0 ? fresh : letters, rng)
  while (word.length < length) word += pick(letters, rng)
  return word
}

export function pickMeteorWord(
  letters: string[],
  wave: number,
  onScreen: string[],
  rng: () => number,
): string {
  const allowed = new Set(letters.length > 0 ? letters : ALPHABET)
  const usable = [...allowed]
  const max = meteorMaxLength(wave)
  const min = meteorMinLength(wave)
  const fits = ALL_WORDS.filter((w) => w.length <= max && [...w].every((ch) => allowed.has(ch)))
  const ranged = fits.filter((w) => w.length >= min)
  const pool = ranged.length >= MIN_REAL_WORDS ? ranged : fits
  const taken = new Set(onScreen.map((w) => w[0]))
  const freshLetters = usable.filter((ch) => !taken.has(ch))
  if (pool.length < MIN_REAL_WORDS) return synthesize(usable, wave, freshLetters, rng)
  const freshWords = pool.filter((w) => !taken.has(w[0]) && !onScreen.includes(w))
  return pick(freshWords.length > 0 ? freshWords : pool, rng)
}

export function createMeteorGame(letters: string[] = ALPHABET): MeteorGameState {
  return {
    letters: letters.length > 0 ? letters : ALPHABET,
    meteors: [],
    lockedId: null,
    wave: 1,
    spawnedInWave: 0,
    lives: METEOR_LIVES,
    destroyed: 0,
    misses: 0,
    combo: 0,
    maxCombo: 0,
    score: 0,
    nextId: 1,
    spawnInMs: 0,
    elapsedMs: 0,
    finished: false,
    won: false,
  }
}

function spawn(state: MeteorGameState, rng: () => number): Meteor {
  const word = pickMeteorWord(
    state.letters,
    state.wave,
    state.meteors.map((m) => m.word),
    rng,
  )
  let x = X_MIN + rng() * (X_MAX - X_MIN)
  for (
    let i = 0;
    i < SPAWN_TRIES && state.meteors.some((m) => m.y < TOP_ZONE_Y && Math.abs(m.x - x) < MIN_GAP_X);
    i++
  ) {
    x = X_MIN + rng() * (X_MAX - X_MIN)
  }
  return { id: state.nextId, word, typed: 0, x, y: 0, speed: meteorSpeed(state.wave) }
}

function settle(state: MeteorGameState): MeteorGameState {
  if (state.lives <= 0) {
    return { ...state, lives: 0, lockedId: null, finished: true, won: false }
  }
  if (state.meteors.length > 0 || state.spawnedInWave < meteorWaveSize(state.wave)) return state
  if (state.wave >= METEOR_WAVES) return { ...state, finished: true, won: true }
  return {
    ...state,
    wave: state.wave + 1,
    spawnedInWave: 0,
    spawnInMs: METEOR_WAVE_PAUSE_MS,
  }
}

export function tickMeteors(
  state: MeteorGameState,
  dtMs: number,
  rng: () => number,
): MeteorGameState {
  if (state.finished || dtMs <= 0) return state
  const dt = dtMs / 1000
  const moved = state.meteors.map((m) => ({ ...m, y: m.y + m.speed * dt }))
  const kept = moved.filter((m) => m.y < 1)
  const lockedGone = state.lockedId !== null && !kept.some((m) => m.id === state.lockedId)
  let next: MeteorGameState = {
    ...state,
    meteors: kept,
    lockedId: lockedGone ? null : state.lockedId,
    lives: state.lives - (moved.length - kept.length),
    elapsedMs: state.elapsedMs + dtMs,
    spawnInMs: state.spawnInMs - dtMs,
  }
  if (next.lives <= 0) return settle(next)
  if (
    next.spawnInMs <= 0 &&
    next.spawnedInWave < meteorWaveSize(next.wave) &&
    next.meteors.length < METEOR_MAX_ON_SCREEN
  ) {
    const meteor = spawn(next, rng)
    next = {
      ...next,
      meteors: [...next.meteors, meteor],
      nextId: next.nextId + 1,
      spawnedInWave: next.spawnedInWave + 1,
      spawnInMs: meteorSpawnMs(next.wave),
    }
  }
  return settle(next)
}

function findTarget(state: MeteorGameState, ch: string): Meteor | null {
  if (state.lockedId !== null) {
    return state.meteors.find((m) => m.id === state.lockedId) ?? null
  }
  let best: Meteor | null = null
  for (const m of state.meteors) {
    if (m.word[0] === ch && (best === null || m.y > best.y)) best = m
  }
  return best
}

export function typeMeteor(
  state: MeteorGameState,
  char: string,
): { state: MeteorGameState; result: MeteorHit | null; meteor: Meteor | null } {
  const ch = char.toLowerCase()
  if (state.finished || !/^[a-z]$/.test(ch)) return { state, result: null, meteor: null }
  const target = findTarget(state, ch)
  if (!target || target.word[target.typed] !== ch) {
    return {
      state: { ...state, misses: state.misses + 1, combo: 0 },
      result: 'miss',
      meteor: target,
    }
  }
  const combo = state.combo + 1
  const scored = {
    ...state,
    score: state.score + calculateCharScore(state.combo),
    combo,
    maxCombo: Math.max(state.maxCombo, combo),
  }
  const hit = { ...target, typed: target.typed + 1 }
  if (hit.typed >= hit.word.length) {
    const next = settle({
      ...scored,
      meteors: state.meteors.filter((m) => m.id !== hit.id),
      lockedId: null,
      destroyed: state.destroyed + 1,
    })
    return { state: next, result: 'destroy', meteor: hit }
  }
  return {
    state: {
      ...scored,
      meteors: state.meteors.map((m) => (m.id === hit.id ? hit : m)),
      lockedId: hit.id,
    },
    result: state.lockedId === null ? 'lock' : 'hit',
    meteor: hit,
  }
}

export function meteorStars(state: MeteorGameState): 1 | 2 | 3 {
  if (!state.won) return 1
  return state.lives >= METEOR_LIVES ? 3 : 2
}
