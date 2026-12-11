import type {
  CampaignChapter,
  CampaignChapterId,
  CampaignProgress,
  CampaignStage,
  CampaignStageView,
  GameState,
} from './types'
import { WORDS } from './words'
import { computeWordBoundaries, createStateFromCustomText } from './engine'

export const CAMPAIGN_UNLOCK_STARS = 2

const MAX_STARS = 3
const PUNCTUATION = '.,!?'
const DIGITS = '0123456789'
const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

export const CAMPAIGN_CHAPTERS: CampaignChapter[] = [
  { id: 'beach', emoji: '🏖️', titleKey: 'advChapterBeach' },
  { id: 'forest', emoji: '🌲', titleKey: 'advChapterForest' },
  { id: 'mountain', emoji: '⛰️', titleKey: 'advChapterMountain' },
  { id: 'castle', emoji: '🏰', titleKey: 'advChapterCastle' },
  { id: 'sky', emoji: '🌈', titleKey: 'advChapterSky' },
]

export const CAMPAIGN_WORDS: string[] = [
  'dad',
  'sad',
  'lad',
  'add',
  'all',
  'ask',
  'fall',
  'flask',
  'glass',
  'salad',
  'hall',
  'gas',
  'had',
  'has',
  'lass',
  'flag',
  'dash',
  'half',
  'shall',
  'alas',
  'jag',
  'lag',
  'sag',
  'gal',
  'gala',
  'hash',
  'slash',
  'skid',
  'kid',
  'lid',
  'did',
  'hid',
  'side',
  'said',
  'like',
  'fish',
  'dish',
  'desk',
  'idea',
  'feel',
  'seed',
  'see',
  'fee',
  'she',
  'he',
  'his',
  'is',
  'if',
  'red',
  'rug',
  'ride',
  'rush',
  'sure',
  'hurt',
  'tree',
  'tide',
  'tray',
  'yard',
  'yes',
  'try',
  'toy',
  'top',
  'pot',
  'pie',
  'pig',
  'wish',
  'word',
  'wood',
  'water',
  'paper',
  'quiet',
  'quilt',
  'quite',
  'pretty',
  'power',
  'type',
  'happy',
  'party',
  'puppy',
  'pour',
  'cat',
  'cake',
  'moon',
  'milk',
  'come',
  'camp',
  'vase',
  'very',
  'van',
  'nest',
  'name',
  'sun',
  'fun',
  'box',
  'fox',
  'zoo',
  'zebra',
  'brave',
  'bike',
  'mix',
]

interface StageSeed {
  id: string
  chapter: CampaignChapterId
  newKeys: string
  newKeysLabel: string
  story?: string
  titleKey?: string
  introKey?: string
}

const STAGE_SEEDS: StageSeed[] = [
  { id: 'beach-1', chapter: 'beach', newKeys: 'fj', newKeysLabel: 'F J' },
  { id: 'beach-2', chapter: 'beach', newKeys: 'dk', newKeysLabel: 'D K' },
  { id: 'beach-3', chapter: 'beach', newKeys: 'sl', newKeysLabel: 'S L' },
  { id: 'beach-4', chapter: 'beach', newKeys: 'agh', newKeysLabel: 'A G H' },
  {
    id: 'beach-story',
    chapter: 'beach',
    newKeys: '',
    newKeysLabel: '',
    story: 'dad has a salad a lad has a flask alas a glass falls',
    titleKey: 'advStoryBeach',
    introKey: 'advStoryBeachIntro',
  },
  { id: 'forest-1', chapter: 'forest', newKeys: 'ei', newKeysLabel: 'E I' },
  { id: 'forest-2', chapter: 'forest', newKeys: 'ru', newKeysLabel: 'R U' },
  { id: 'forest-3', chapter: 'forest', newKeys: 'ty', newKeysLabel: 'T Y' },
  { id: 'forest-4', chapter: 'forest', newKeys: 'wo', newKeysLabel: 'W O' },
  { id: 'forest-5', chapter: 'forest', newKeys: 'qp', newKeysLabel: 'Q P' },
  {
    id: 'forest-story',
    chapter: 'forest',
    newKeys: '',
    newKeysLabel: '',
    story:
      'the little sea turtle said hi to a fish they played tag all day so the fish was quite happy',
    titleKey: 'advStoryForest',
    introKey: 'advStoryForestIntro',
  },
  { id: 'mountain-1', chapter: 'mountain', newKeys: 'cm', newKeysLabel: 'C M' },
  { id: 'mountain-2', chapter: 'mountain', newKeys: 'vn', newKeysLabel: 'V N' },
  { id: 'mountain-3', chapter: 'mountain', newKeys: 'bxz', newKeysLabel: 'B X Z' },
  {
    id: 'mountain-story',
    chapter: 'mountain',
    newKeys: '',
    newKeysLabel: '',
    story: 'a brave fox climbs the big mountain and a zebra waves from the valley below',
    titleKey: 'advStoryMountain',
    introKey: 'advStoryMountainIntro',
  },
  { id: 'castle-1', chapter: 'castle', newKeys: '123', newKeysLabel: '1 2 3' },
  { id: 'castle-2', chapter: 'castle', newKeys: '456', newKeysLabel: '4 5 6' },
  { id: 'castle-3', chapter: 'castle', newKeys: '7890', newKeysLabel: '7 8 9 0' },
  {
    id: 'castle-story',
    chapter: 'castle',
    newKeys: '',
    newKeysLabel: '',
    story: 'the castle has 7 towers and 12 doors the king counts 365 stars and 40 owls before bed',
    titleKey: 'advStoryCastle',
    introKey: 'advStoryCastleIntro',
  },
  { id: 'sky-1', chapter: 'sky', newKeys: UPPERCASE, newKeysLabel: 'Shift' },
  { id: 'sky-2', chapter: 'sky', newKeys: '.,', newKeysLabel: '. ,' },
  { id: 'sky-3', chapter: 'sky', newKeys: '!?', newKeysLabel: '! ?' },
  {
    id: 'sky-story',
    chapter: 'sky',
    newKeys: '',
    newKeysLabel: '',
    story: 'Look up, Mia! The sky is full of kites. Can you see 3 red ones? We did it, friends!',
    titleKey: 'advStorySky',
    introKey: 'advStorySkyIntro',
  },
]

function buildCampaign(seeds: StageSeed[]): CampaignStage[] {
  let keys = ''
  return seeds.map((seed) => {
    for (const ch of seed.newKeys) {
      if (!keys.includes(ch)) keys += ch
    }
    return { ...seed, keys }
  })
}

export const CAMPAIGN: CampaignStage[] = buildCampaign(STAGE_SEEDS)

const STAGE_IDS = new Set(CAMPAIGN.map((s) => s.id))

const DICTIONARY: string[] = [
  ...new Set([...CAMPAIGN_WORDS, ...WORDS.easy, ...WORDS.medium, ...WORDS.hard]),
]

export function isCampaignStageId(id: string): boolean {
  return STAGE_IDS.has(id)
}

function getStage(stageId: string): CampaignStage {
  return CAMPAIGN.find((s) => s.id === stageId) ?? CAMPAIGN[0]
}

function pick<T>(items: readonly T[], random: () => number): T {
  const idx = Math.min(items.length - 1, Math.floor(random() * items.length))
  return items[Math.max(0, idx)]
}

function onlyChars(source: string, allowed: string): string {
  return [...source].filter((ch) => allowed.includes(ch)).join('')
}

function synthesize(letters: string, random: () => number): string {
  const len = 2 + Math.floor(random() * 4)
  let word = ''
  for (let i = 0; i < len; i++) word += pick([...letters], random)
  return word
}

function capitalize(word: string, keys: string): string {
  const upper = word[0].toUpperCase()
  return keys.includes(upper) ? upper + word.slice(1) : word
}

interface StageAlphabet {
  keys: string
  letters: string
  digits: string
  punct: string
  pool: string[]
}

function alphabetOf(stage: CampaignStage): StageAlphabet {
  const letters = onlyChars(stage.keys, 'abcdefghijklmnopqrstuvwxyz')
  return {
    keys: stage.keys,
    letters,
    digits: onlyChars(stage.keys, DIGITS),
    punct: onlyChars(stage.keys, PUNCTUATION),
    pool: DICTIONARY.filter((w) => [...w].every((ch) => letters.includes(ch))),
  }
}

function baseWord(a: StageAlphabet, random: () => number): string {
  return a.pool.length > 0 ? pick(a.pool, random) : synthesize(a.letters, random)
}

function digitGroup(a: StageAlphabet, must: string | null, random: () => number): string {
  const len = 1 + Math.floor(random() * 3)
  const chars: string[] = []
  for (let i = 0; i < len; i++) chars.push(pick([...a.digits], random))
  if (must !== null) chars[Math.floor(random() * chars.length) % chars.length] = must
  return chars.join('')
}

function wordWithKey(a: StageAlphabet, key: string, random: () => number): string {
  if (DIGITS.includes(key)) return digitGroup(a, key, random)
  if (PUNCTUATION.includes(key)) return baseWord(a, random) + key
  if (UPPERCASE.includes(key)) {
    const lower = key.toLowerCase()
    const starting = a.pool.filter((w) => w[0] === lower)
    const word =
      starting.length > 0 ? pick(starting, random) : lower + synthesize(a.letters, random)
    return key + word.slice(1)
  }
  const containing = a.pool.filter((w) => w.includes(key))
  if (containing.length > 0) return pick(containing, random)
  const chars = [...synthesize(a.letters, random)]
  chars[Math.floor(random() * chars.length) % chars.length] = key
  return chars.join('')
}

function practiceWord(a: StageAlphabet, random: () => number): string {
  if (a.digits.length > 0 && random() < 0.2) return digitGroup(a, null, random)
  let word = baseWord(a, random)
  if (random() < 0.3) word = capitalize(word, a.keys)
  if (a.punct.length > 0 && random() < 0.3) word += pick([...a.punct], random)
  return word
}

export function generateCampaignWords(
  stage: CampaignStage,
  count: number,
  random: () => number,
): string[] {
  const a = alphabetOf(stage)
  const newKeys = [...stage.newKeys]
  const words: string[] = []
  for (let i = 0; i < count; i++) {
    const wantsNew = newKeys.length > 0 && i % 2 === 0
    words.push(wantsNew ? wordWithKey(a, pick(newKeys, random), random) : practiceWord(a, random))
  }
  return words
}

export function createCampaignState(
  stageId: string,
  wordCount: number,
  random: () => number,
): GameState {
  const stage = getStage(stageId)
  const text = stage.story ?? generateCampaignWords(stage, wordCount, random).join(' ')
  return {
    ...createStateFromCustomText('', 'easy'),
    gameMode: 'lesson',
    text,
    wordBoundaries: computeWordBoundaries(text),
  }
}

function starsOf(progress: CampaignProgress, id: string): number {
  const v = Object.prototype.hasOwnProperty.call(progress, id) ? progress[id] : 0
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
}

export function getCampaignViews(progress: CampaignProgress): CampaignStageView[] {
  let currentFound = false
  return CAMPAIGN.map((stage) => {
    const stars = starsOf(progress, stage.id)
    if (currentFound) return { stage, stars, status: 'locked' as const }
    if (stars >= CAMPAIGN_UNLOCK_STARS) return { stage, stars, status: 'done' as const }
    currentFound = true
    return { stage, stars, status: 'current' as const }
  })
}

export function recordCampaignStars(
  progress: CampaignProgress,
  stageId: string,
  stars: number,
): CampaignProgress {
  const view = getCampaignViews(progress).find((v) => v.stage.id === stageId)
  if (!view || view.status === 'locked') return progress
  const earned = Number.isFinite(stars) ? Math.min(MAX_STARS, Math.max(0, Math.floor(stars))) : 0
  const best = Math.max(view.stars, earned)
  if (best === view.stars) return progress
  return { ...progress, [stageId]: best }
}
