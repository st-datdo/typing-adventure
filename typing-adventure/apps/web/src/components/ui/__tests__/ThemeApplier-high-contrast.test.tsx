import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

type State = { theme: string; lang: string; readableFont: boolean; highContrast: boolean }

const DEFAULTS: State = { theme: 'light', lang: 'vi', readableFont: false, highContrast: false }
const h = vi.hoisted(() => ({
  live: {} as Record<string, unknown>,
  rendered: {} as Record<string, unknown>,
  effects: [] as { run: () => void; deps: unknown[] }[],
}))

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useEffect: (run: () => void, deps: unknown[]) => void h.effects.push({ run, deps }),
}))

vi.mock('@/stores/settings-store', () => ({
  useSettingsStore: Object.assign((pick: (s: unknown) => unknown) => pick(h.rendered), {
    getState: () => h.live,
  }),
}))

import { ThemeApplier } from '../ThemeApplier'

const NAME = 'data-high-contrast'
let attrs: Map<string, string>
let log: string[]
let previous: unknown[][]

function render(rendered: State, live: State = rendered) {
  h.rendered = { ...rendered }
  h.live = { ...live }
  h.effects = []
  renderToStaticMarkup(<ThemeApplier />)
  h.effects.forEach(({ run, deps }, i) => {
    const before = previous[i]
    if (!before || deps.some((d, j) => !Object.is(d, before[j]))) run()
  })
  previous = h.effects.map((e) => e.deps)
}

beforeEach(() => {
  attrs = new Map()
  log = []
  previous = []
  vi.stubGlobal('document', {
    documentElement: {
      setAttribute: (name: string, value: string) => {
        attrs.set(name, value)
        log.push(`set ${name}`)
      },
      removeAttribute: (name: string) => {
        attrs.delete(name)
        log.push(`remove ${name}`)
      },
    },
  })
})

afterEach(() => vi.unstubAllGlobals())

describe('ThemeApplier high contrast', () => {
  it('AC-04 leaves the attribute off by default', () => {
    render(DEFAULTS)
    expect(attrs.has(NAME)).toBe(false)
    expect(attrs.get('data-theme')).toBe('light')
  })

  it('AC-04 AC-05 follows the setting both ways and keeps the theme', () => {
    const on = { ...DEFAULTS, theme: 'dark', highContrast: true }
    render({ ...on, highContrast: false })
    render(on)
    expect(attrs.get(NAME)).toBe('true')
    render({ ...on, highContrast: false })
    expect(attrs.has(NAME)).toBe(false)
    expect(attrs.get('data-theme')).toBe('dark')
    expect(log.filter((l) => l === 'set data-theme')).toHaveLength(1)
  })

  it('AC-05 never removes the booted attribute while hydration renders defaults', () => {
    const saved = { ...DEFAULTS, highContrast: true }
    attrs.set(NAME, 'true')
    render(DEFAULTS, saved)
    render(saved)
    expect(attrs.get(NAME)).toBe('true')
    expect(log).not.toContain(`remove ${NAME}`)
  })
})
