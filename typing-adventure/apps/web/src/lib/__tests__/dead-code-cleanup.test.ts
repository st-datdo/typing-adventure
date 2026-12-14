import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const lib = join(__dirname, '..')

describe('dead code cleanup', () => {
  it('DC-01 lib/performance.ts no longer exists', () => {
    expect(existsSync(join(lib, 'performance.ts'))).toBe(false)
  })

  it('DC-02 lib/mistake-map.ts has no comments', () => {
    const src = readFileSync(join(lib, 'mistake-map.ts'), 'utf8')
    expect(src).not.toContain('/*')
    expect(src.split('\n').filter((line) => line.trim().startsWith('//'))).toEqual([])
  })
})
