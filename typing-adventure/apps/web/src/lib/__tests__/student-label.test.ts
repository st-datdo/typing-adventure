import { describe, expect, it } from 'vitest'
import { studentLabel } from '../student-label'

describe('studentLabel', () => {
  it.each([
    ['Bé An', 'an@x.io', 'Bé An'],
    ['Bé An', null, 'Bé An'],
    [null, 'an@x.io', 'an'],
    ['  ', 'an@x.io', 'an'],
    [null, null, 'Unknown'],
    ['', '', 'Unknown'],
  ])('AC-03 name %j and email %j give %j', (name, email, expected) => {
    expect(studentLabel({ name, email })).toBe(expected)
  })
})
