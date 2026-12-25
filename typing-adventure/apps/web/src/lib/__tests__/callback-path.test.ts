import { describe, expect, it } from 'vitest'
import { safeCallbackPath, withCallback } from '../callback-path'

const ORIGIN = 'https://app.example'

const CASES: [string | null | undefined, string][] = [
  [null, '/'],
  [undefined, '/'],
  ['', '/'],
  ['/', '/'],
  ['/join/abc', '/join/abc'],
  ['/lobby?room=1#top', '/lobby?room=1#top'],
  ['https://app.example/join/abc', '/join/abc'],
  ['http://localhost:3001/join/abc?x=1', '/join/abc?x=1'],
  ['https://evil.com/x', '/x'],
  ['https://evil.com', '/'],
  ['//evil.com', '/'],
  ['///evil.com', '/'],
  ['https://a.com//evil.com', '/evil.com'],
  ['https://a.com/\\evil.com', '/evil.com'],
  ['/.//evil.com', '/evil.com'],
  ['/x/..//evil.com', '/evil.com'],
  ['/\\evil.com', '/'],
  ['\\\\evil.com', '/'],
  ['/\t/evil.com', '/'],
  ['javascript:alert(1)', '/'],
  ['data:text/html,x', '/'],
  ['https://', '/'],
]

describe('safeCallbackPath', () => {
  it.each(CASES)('AC-05 turns %j into %j', (value, expected) => {
    const path = safeCallbackPath(value)
    expect(path).toBe(expected)
    expect(path).toMatch(/^\/(?![/\\])/)
    expect(new URL(path, ORIGIN).origin).toBe(ORIGIN)
  })
})

describe('withCallback', () => {
  it('AC-04 carries the path to the other auth page', () => {
    const url = new URL(withCallback('/register', '/join/abc?x=1'), ORIGIN)
    expect(url.pathname).toBe('/register')
    expect(url.searchParams.get('callbackUrl')).toBe('/join/abc?x=1')
  })

  it('AC-04 leaves the link alone when the target is home', () => {
    expect(withCallback('/login', '/')).toBe('/login')
  })
})
