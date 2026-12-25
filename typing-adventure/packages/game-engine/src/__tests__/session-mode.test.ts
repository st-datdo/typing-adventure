import { describe, expect, it } from 'vitest'
import { CAMPAIGN, createCampaignState } from '../campaign'
import { createInitialState, createStateFromCustomText, processKeypress } from '../engine'
import { SESSION_MODES, isPracticeSession, sessionModeOf } from '../session-mode'
import type { GameMode } from '../types'
import { createWeakPracticeState } from '../weak-practice'

const MODES: GameMode[] = ['classic', 'lesson', 'timeAttack', 'challenge']

describe('session mode', () => {
  it('AC-01 custom text is marked as custom practice and stays classic', () => {
    const state = createStateFromCustomText('aaaa aaaa', 'hard')
    expect(state.practice).toBe('custom')
    expect(state.gameMode).toBe('classic')
    expect(state.text).toBe('aaaa aaaa')
    expect(sessionModeOf(state)).toBe('custom')
  })

  it('AC-01 weak-key practice is marked as weak and stays classic', () => {
    const state = createWeakPracticeState(['a', 's'], 'medium', 5, () => 0)
    expect(state.practice).toBe('weak')
    expect(state.gameMode).toBe('classic')
    expect(sessionModeOf(state)).toBe('weakPractice')
  })

  it('AC-01 the mark survives until the game is finished', () => {
    let state = createStateFromCustomText('ab', 'easy')
    for (const ch of ['x', 'a', 'b']) state = processKeypress(state, ch).newState
    expect(state.isFinished).toBe(true)
    expect(sessionModeOf(state)).toBe('custom')
  })

  it.each(MODES)('AC-01 a normal %s game keeps its own mode', (mode) => {
    const state = createInitialState(mode, 'easy', 5)
    expect(state).not.toHaveProperty('practice')
    expect(sessionModeOf(state)).toBe(mode)
  })

  it('AC-01 campaign stages are not practice', () => {
    const state = createCampaignState(CAMPAIGN[0].id, 5, () => 0)
    expect(state).not.toHaveProperty('practice')
    expect(sessionModeOf(state)).toBe('lesson')
  })

  it('AC-01 lists every session mode and tells practice apart', () => {
    expect([...SESSION_MODES]).toEqual([...MODES, 'custom', 'weakPractice'])
    expect(SESSION_MODES.filter(isPracticeSession)).toEqual(['custom', 'weakPractice'])
    expect(isPracticeSession('words')).toBe(false)
  })
})
