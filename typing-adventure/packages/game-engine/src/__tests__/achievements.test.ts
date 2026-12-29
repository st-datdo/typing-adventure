import { describe, it, expect } from 'vitest'
import { ACHIEVEMENTS, checkAchievements } from '../achievements'
import type { UserRecord, HistoryEntry } from '../types'

function makeRecords(overrides: Partial<UserRecord> = {}): UserRecord {
  return {
    bestWpm: { easy: 0, medium: 0, hard: 0 },
    bestAccuracy: { easy: 0, medium: 0, hard: 0 },
    bestScore: { easy: 0, medium: 0, hard: 0 },
    totalGames: 0,
    totalWords: 0,
    dayStreak: 0,
    lastPlayDate: null,
    ...overrides,
  }
}

function makeHistory(overrides: Partial<HistoryEntry> = {}): HistoryEntry {
  return {
    date: '2026-04-29',
    level: 'easy',
    wpm: 30,
    cps: 2.5,
    accuracy: 90,
    time: 30,
    wordCount: 10,
    score: 500,
    stars: 2,
    maxCombo: 10,
    ...overrides,
  }
}

describe('ACHIEVEMENTS', () => {
  it('DG-05 has 18 achievements', () => {
    expect(ACHIEVEMENTS).toHaveLength(18)
  })

  it('DG-05 includes goal_3 and goal_7 with their i18n keys', () => {
    const goal3 = ACHIEVEMENTS.find((a) => a.id === 'goal_3')
    const goal7 = ACHIEVEMENTS.find((a) => a.id === 'goal_7')
    expect(goal3).toMatchObject({ nameKey: 'achGoal3', descKey: 'achGoal3Desc' })
    expect(goal7).toMatchObject({ nameKey: 'achGoal7', descKey: 'achGoal7Desc' })
  })

  it('each achievement has required fields', () => {
    for (const ach of ACHIEVEMENTS) {
      expect(ach.id).toBeTruthy()
      expect(ach.icon).toBeTruthy()
      expect(ach.nameKey).toBeTruthy()
      expect(ach.descKey).toBeTruthy()
      expect(typeof ach.check).toBe('function')
    }
  })
})

describe('checkAchievements', () => {
  it('returns empty when no achievements earned', () => {
    const records = makeRecords()
    const result = checkAchievements(records, [], [])
    expect(result).toEqual([])
  })

  it('unlocks first_game after 1 game', () => {
    const records = makeRecords({ totalGames: 1 })
    const result = checkAchievements(records, [makeHistory()], [])
    expect(result).toContain('first_game')
  })

  it('does not re-unlock already unlocked achievements', () => {
    const records = makeRecords({ totalGames: 1 })
    const result = checkAchievements(records, [makeHistory()], ['first_game'])
    expect(result).not.toContain('first_game')
  })

  it('unlocks streak achievements', () => {
    const records = makeRecords({ dayStreak: 7 })
    const result = checkAchievements(records, [], [])
    expect(result).toContain('streak_3')
    expect(result).toContain('streak_7')
  })

  it('unlocks WPM achievements', () => {
    const records = makeRecords({ bestWpm: { easy: 45, medium: 0, hard: 0 } })
    const result = checkAchievements(records, [], [])
    expect(result).toContain('wpm_20')
    expect(result).toContain('wpm_40')
    expect(result).not.toContain('wpm_60')
  })

  it('unlocks perfect accuracy', () => {
    const history = [makeHistory({ accuracy: 100 })]
    const result = checkAchievements(makeRecords(), history, [])
    expect(result).toContain('perfect')
  })

  it('unlocks combo_50', () => {
    const history = [makeHistory({ maxCombo: 55 })]
    const result = checkAchievements(makeRecords(), history, [])
    expect(result).toContain('combo_50')
  })

  it('unlocks cps_5', () => {
    const history = [makeHistory({ cps: 5.5 })]
    const result = checkAchievements(makeRecords(), history, [])
    expect(result).toContain('cps_5')
  })

  it('unlocks three_star_all when all levels have 3 stars', () => {
    const history = [
      makeHistory({ level: 'easy', stars: 3 }),
      makeHistory({ level: 'medium', stars: 3 }),
      makeHistory({ level: 'hard', stars: 3 }),
    ]
    const result = checkAchievements(makeRecords(), history, [])
    expect(result).toContain('three_star_all')
  })
})

describe('practice games and skill achievements', () => {
  const SKILL_IDS = ['perfect', 'three_star_all', 'combo_50', 'cps_5']
  const LEVELS = ['easy', 'medium', 'hard'] as const
  const qualifying = (overrides: Partial<HistoryEntry> = {}) =>
    LEVELS.map((level) =>
      makeHistory({ level, accuracy: 100, stars: 3, maxCombo: 50, cps: 5, ...overrides }),
    )

  it('AC-01 practice games alone unlock no skill achievement', () => {
    expect(checkAchievements(makeRecords(), qualifying({ practice: true }), [])).toEqual([])
  })

  it('AC-02 the same numbers in normal games unlock all four', () => {
    expect(checkAchievements(makeRecords(), qualifying(), [])).toEqual(SKILL_IDS)
  })

  it('AC-02 practice games mixed in do not block normal games', () => {
    const history = [
      ...qualifying({ practice: true, cps: 9, maxCombo: 90 }),
      ...qualifying(),
      ...qualifying({ practice: true }),
    ]
    expect(checkAchievements(makeRecords(), history, [])).toEqual(SKILL_IDS)
  })

  it.each(LEVELS)('AC-02 three_star_all stays locked when %s has 3 stars by practice', (level) => {
    const history = qualifying().map((g) => (g.level === level ? { ...g, practice: true } : g))
    expect(checkAchievements(makeRecords(), history, [])).toEqual(['perfect', 'combo_50', 'cps_5'])
  })
})

describe('goal streak achievements', () => {
  it('DG-05 no goal streak unlocks nothing goal-related', () => {
    const result = checkAchievements(makeRecords(), [], [])
    expect(result).not.toContain('goal_3')
    expect(result).not.toContain('goal_7')
  })

  it('DG-05 goal streak 2 does not unlock goal_3', () => {
    expect(checkAchievements(makeRecords({ goalStreak: 2 }), [], [])).not.toContain('goal_3')
  })

  it('DG-05 goal streak 3 unlocks goal_3 only', () => {
    const result = checkAchievements(makeRecords({ goalStreak: 3 }), [], [])
    expect(result).toContain('goal_3')
    expect(result).not.toContain('goal_7')
  })

  it('DG-05 goal streak 7 unlocks goal_3 and goal_7', () => {
    const result = checkAchievements(makeRecords({ goalStreak: 7 }), [], [])
    expect(result).toContain('goal_3')
    expect(result).toContain('goal_7')
  })

  it('DG-05 day streak alone does not unlock goal badges', () => {
    const result = checkAchievements(makeRecords({ dayStreak: 30 }), [], [])
    expect(result).not.toContain('goal_3')
    expect(result).not.toContain('goal_7')
  })
})
