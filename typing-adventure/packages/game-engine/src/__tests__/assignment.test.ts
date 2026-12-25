import { describe, expect, it } from 'vitest'
import { ASSIGNMENT_MODES, LESSONS, isAssignmentMode, isLessonIndex } from '../index'

describe('isAssignmentMode', () => {
  it('AC-02 lists the four modes a teacher can assign', () => {
    expect(ASSIGNMENT_MODES).toEqual(['classic', 'lesson', 'timeAttack', 'challenge'])
  })

  it.each(['classic', 'lesson', 'timeAttack', 'challenge'])('AC-02 accepts %s', (mode) => {
    expect(isAssignmentMode(mode)).toBe(true)
  })

  it.each(['words', 'sentences', '', 'Classic', 'toString'])('AC-02 rejects "%s"', (mode) => {
    expect(isAssignmentMode(mode)).toBe(false)
  })
})

describe('isLessonIndex', () => {
  it('AC-02 accepts the first and the last lesson', () => {
    expect(isLessonIndex(0)).toBe(true)
    expect(isLessonIndex(LESSONS.length - 1)).toBe(true)
  })

  it.each([-1, LESSONS.length, 1.5, NaN, Infinity])('AC-02 rejects %s', (index) => {
    expect(isLessonIndex(index)).toBe(false)
  })
})
