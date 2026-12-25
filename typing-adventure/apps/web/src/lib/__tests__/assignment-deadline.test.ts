import { describe, expect, it } from 'vitest'
import { formatDeadline, isOverdue } from '../assignment-deadline'

const NOON = new Date('2026-12-25T05:00:00.000Z')

describe('isOverdue', () => {
  it('AC-05 is late when the deadline was yesterday', () => {
    expect(isOverdue('2026-12-24T00:00:00.000Z', NOON)).toBe(true)
  })

  it('AC-05 is not late during the whole deadline day in Vietnam', () => {
    const deadline = '2026-12-25T00:00:00.000Z'
    expect(isOverdue(deadline, new Date('2026-12-24T17:00:00.000Z'))).toBe(false)
    expect(isOverdue(deadline, NOON)).toBe(false)
    expect(isOverdue(deadline, new Date('2026-12-25T16:59:59.999Z'))).toBe(false)
    expect(isOverdue(deadline, new Date('2026-12-25T17:00:00.000Z'))).toBe(true)
  })

  it('AC-05 is not late when the deadline is tomorrow', () => {
    expect(isOverdue('2026-12-26T00:00:00.000Z', NOON)).toBe(false)
  })

  it('AC-05 is never late without a deadline', () => {
    expect(isOverdue(null, NOON)).toBe(false)
  })
})

describe('formatDeadline', () => {
  it('AC-07 follows the language', () => {
    expect(formatDeadline('2026-12-05T00:00:00.000Z', 'vi')).toBe('05/12/2026')
    expect(formatDeadline('2026-12-05T00:00:00.000Z', 'en')).toBe('Dec 5, 2026')
  })
})
