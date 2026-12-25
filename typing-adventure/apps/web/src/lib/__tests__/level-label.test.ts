import { describe, expect, it } from 'vitest'
import { levelLabel } from '../level-label'

describe('levelLabel', () => {
  it.each([
    ['vi', 'easy', '🐣 Dễ'],
    ['vi', 'medium', '🐥 Vừa'],
    ['vi', 'hard', '🦅 Khó'],
    ['en', 'easy', '🐣 Easy'],
    ['en', 'medium', '🐥 Medium'],
    ['en', 'hard', '🦅 Hard'],
  ] as const)('AC-03 %s %s', (lang, level, label) => {
    expect(levelLabel(lang, level)).toBe(label)
  })

  it.each(['expert', '', 'constructor'])('AC-03 returns unknown level %j as is', (level) => {
    expect(levelLabel('vi', level)).toBe(level)
    expect(levelLabel('en', level)).toBe(level)
  })
})
