import { describe, expect, it } from 'vitest'
import { readStyle, ruleFor } from './css-helpers'

const tokens = readStyle('tokens.css')

describe('readable font tokens', () => {
  it('RF-02 data-font readable points --font-kid at the readable font', () => {
    expect(ruleFor(tokens, ':root[data-font="readable"]')['--font-kid']).toBe(
      'var(--font-readable)',
    )
  })

  it('RF-02 the default root does not override --font-kid', () => {
    expect(ruleFor(tokens, ':root')['--font-kid']).toBeUndefined()
  })
})
