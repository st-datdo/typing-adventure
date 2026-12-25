import { describe, expect, it } from 'vitest'
import { cssBlocks, cssDecls, readStyle } from './css-helpers'

const ATTR = '[data-high-contrast="true"]'
const THEMES = ['light', 'dark', 'colorful'] as const
type Theme = (typeof THEMES)[number]

interface El {
  tag: string
  classes: string[]
  attrs: Record<string, string>
  parent: El | null
}

interface Rule {
  selector: string
  decls: Record<string, string>
}

const globals = readStyle('globals.css')
const imports = [...globals.matchAll(/@import\s+['"]\.\/([^'"]+)['"]/g)].map((m) => m[1])
const withoutStatements = (css: string) => css.replace(/@(?:tailwind|import)[^;{}]*;/g, '')

const rules: Rule[] = [...imports, 'globals.css'].flatMap((file) =>
  cssBlocks(withoutStatements(readStyle(file))).flatMap((b) => {
    const decls = cssDecls(b.body)
    return b.selectors.map((selector) => ({ selector, decls }))
  }),
)

const COMPOUND = /^(?:[a-z][\w-]*|\*|\.[\w-]+|\[[^\]]+\]|:root|:not\([^()]+\)|:disabled)+$/
const PART = /[a-z][\w-]*|\*|\.[\w-]+|\[[^\]]+\]|:not\([^()]+\)|:root|:disabled/g

function matchCompound(el: El, compound: string): number | null {
  if (!COMPOUND.test(compound)) return null
  let spec = 0
  for (const part of compound.match(PART) ?? []) {
    if (part === '*') continue
    if (part.startsWith(':not(')) {
      const inner = part.slice(5, -1)
      if (!COMPOUND.test(inner) || matchCompound(el, inner) !== null) return null
      spec += 100
    } else if (part === ':root') {
      if (el.parent) return null
      spec += 100
    } else if (part === ':disabled') {
      if (el.attrs.disabled === undefined) return null
      spec += 100
    } else if (part.startsWith('.')) {
      if (!el.classes.includes(part.slice(1))) return null
      spec += 100
    } else if (part.startsWith('[')) {
      const [, name, value] = part.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/) ?? []
      if (!name || el.attrs[name] === undefined) return null
      if (value !== undefined && el.attrs[name] !== value) return null
      spec += 100
    } else {
      if (el.tag !== part) return null
      spec += 1
    }
  }
  return spec
}

function specificity(el: El, selector: string): number | null {
  const parts = selector.split(' ')
  let spec = matchCompound(el, parts[parts.length - 1])
  if (spec === null) return null
  let at = el.parent
  for (let i = parts.length - 2; i >= 0; i--) {
    let hit: number | null = null
    while (at && hit === null) {
      hit = matchCompound(at, parts[i])
      at = at.parent
    }
    if (hit === null) return null
    spec += hit
  }
  return spec
}

function cascaded(el: El, props: string[]): { prop: string; value: string } | null {
  let best: { prop: string; value: string; rank: number } | null = null
  for (const rule of rules) {
    const present = Object.keys(rule.decls).filter((p) => props.includes(p))
    if (present.length === 0) continue
    const spec = specificity(el, rule.selector)
    if (spec === null) continue
    for (const prop of present) {
      const raw = rule.decls[prop]
      const rank = spec + (/!important$/.test(raw) ? 1e6 : 0)
      if (!best || rank >= best.rank) {
        best = { prop, value: raw.replace(/\s*!important$/, ''), rank }
      }
    }
  }
  return best
}

function customProp(el: El | null, name: string): string {
  for (let at = el; at; at = at.parent) {
    const own = cascaded(at, [name])
    if (own) return resolve(at, own.value)
  }
  throw new Error(`unresolved ${name}`)
}

function resolve(el: El, value: string): string {
  return value.replace(/var\((--[\w-]+)(?:,[^()]*(?:\([^()]*\))?)?\)/g, (_all, name: string) =>
    customProp(el, name),
  )
}

function computed(el: El, ...props: string[]): string | undefined {
  const hit = cascaded(el, props)
  return hit ? resolve(el, hit.value) : undefined
}

const HEX = /#[0-9a-f]{3,8}\b/i

function colorOf(el: El): string {
  for (let at: El | null = el; at; at = at.parent) {
    const value = computed(at, 'color')
    if (value && !/^(inherit|currentcolor)$/i.test(value)) return value
  }
  throw new Error('no color')
}

function backgroundOf(el: El): string {
  for (let at: El | null = el; at; at = at.parent) {
    const value = computed(at, 'background', 'background-color')
    if (!value || /^(transparent|none)$/.test(value)) continue
    const hex = value.match(HEX)
    if (!hex) throw new Error(`cannot read background ${value}`)
    return hex[0]
  }
  throw new Error('no background')
}

function opacityOf(el: El): number {
  let out = 1
  for (let at: El | null = el; at; at = at.parent) out *= Number(computed(at, 'opacity') ?? 1)
  return out
}

function luminance(hex: string): number {
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) throw new Error(`not an opaque hex: ${hex}`)
  const h = hex.slice(1)
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

function build(theme: Theme, on: boolean, path: string): El {
  const html: El = {
    tag: 'html',
    classes: [],
    attrs: { 'data-theme': theme, ...(on ? { 'data-high-contrast': 'true' } : {}) },
    parent: null,
  }
  let el: El = { tag: 'body', classes: [], attrs: {}, parent: html }
  for (const step of path.split(' ')) {
    const attrs = Object.fromEntries(
      [...step.matchAll(/\[([\w-]+)(?:=([^\]]*))?\]/g)].map((m) => [m[1], m[2] ?? '']),
    )
    const bare = step.replace(/\[[^\]]*\]/g, '')
    el = {
      tag: bare.match(/^[a-z][\w-]*/)?.[0] ?? 'div',
      classes: [...bare.matchAll(/\.([\w-]+)/g)].map((m) => m[1]),
      attrs,
      parent: el,
    }
  }
  return el
}

const WORD = '.ta-screen .word-display-section .word-display'
const KEYBOARD = '.ta-screen .keyboard-section .keyboard-layout .keyboard .keyboard-row'
const NUMPAD = '.ta-screen .keyboard-section .keyboard-layout .numpad'
const STRIP = '.ta-screen section.stats-bar.stats-bar--strip'
const CARDS = '.ta-screen section.stats-bar.stats-bar--cards'
const NAV = '.ta-screen nav.side-nav.side-nav--open'
const MODAL = '.ta-screen .ui-overlay .ui-modal.ta-modal'
const TOPBAR = '.ta-screen .ta-head header.ui-topbar'
const SUPERS = ['rainbow', 'gold', 'galaxy']
const CHAR_STATES = ['pending', 'active', 'correct', 'wrong']
const STATS = ['time', 'cps', 'wpm', 'accuracy', 'score', 'best', 'streak']

const SURFACES: Record<string, string[]> = {
  'typed text': [
    WORD,
    ...SUPERS.map((s) => `${WORD}[data-fx-super=${s}]`),
    '.word-display-section.adv-board .word-display.adv-text',
  ].flatMap((w) => CHAR_STATES.map((s) => `${w} .word span.char.char--${s}`)),
  'word area': [
    '.ta-screen .word-display-section p.ta-hint.error-hint',
    '.ta-screen .word-display-section .word-foot button.ui-chip.ui-chip--text.btn-custom-text',
    '.ta-screen .word-display-section .lives-display.lives--visible',
  ],
  'virtual keyboard': [KEYBOARD, NUMPAD].flatMap((k) =>
    [
      '.key',
      '.key.key--pressed',
      '.key.key--highlight',
      '.key.key--highlight.key--pressed',
      '.key.key--correct',
      '.key.key--highlight.key--pressed.key--correct',
      '.key.key--wrong',
      '.key.key--highlight.key--pressed.key--wrong',
    ].map((key) => `${k} ${key}.key--finger-left-index`),
  ),
  'keyboard extras': [
    '.ta-screen .keyboard-section button.numpad-toggle[aria-pressed=false]',
    '.ta-screen .keyboard-section button.numpad-toggle[aria-pressed=true]',
    '.ta-screen .hands-guide .finger-label.label--visible',
  ],
  'stats bar': [STRIP, CARDS].flatMap((bar) =>
    STATS.flatMap((s) => [
      `${bar} .stat-card.stat-${s} .stat-info span.stat-label`,
      `${bar} .stat-card.stat-${s} .stat-info span.stat-value`,
      `${bar} .stat-card.stat-${s} .stat-icon`,
    ]),
  ),
  'top bar': [
    `${TOPBAR} h1.ui-topbar-title`,
    `${TOPBAR} h1.ui-topbar-title span.ui-topbar-sub`,
    `${TOPBAR} button.ui-chip`,
    `${TOPBAR} span.ui-chip.ui-chip--text.ta-goal span.ta-goal-text`,
    ...['none', 'lit', 'hot', 'super'].flatMap((level) => [
      `${TOPBAR} span.combo-meter[data-level=${level}] span.combo-meter-num`,
      `${TOPBAR} span.combo-meter[data-level=${level}] span.combo-meter-flame`,
    ]),
    '.ta-screen .fx-combo-label span.fx-combo-label-value',
    '.ta-screen .fx-combo-label.fx-combo-label--band-fun span.fx-combo-label-value',
    '.ta-screen .fx-combo-label.fx-combo-label--band-primary span.fx-combo-label-value',
    '.ta-screen .fx-combo-label.fx-combo-label--band-rainbow span.fx-combo-label-value',
    '.ta-screen .fx-combo-label span.fx-combo-label-praise',
    `${TOPBAR} .fx-owl-bubble`,
  ],
  menu: [
    `${NAV} .side-nav-head span.side-nav-title`,
    `${NAV} .side-nav-head button.ui-chip`,
    `${NAV} .side-nav-field label.ui-label`,
    `${NAV} .side-nav-field select.ui-select`,
    `${NAV} .side-nav-field select.ui-select option`,
    `${NAV} .side-nav-field .ta-hint`,
    `${NAV} .choice-cards span.choice-group`,
    ...['.choice-card', '.choice-card.choice-card--on'].flatMap((card) => [
      `${NAV} .choice-cards button${card} span.choice-label`,
      `${NAV} .choice-cards button${card} span.choice-hint`,
      `${NAV} .choice-cards button${card} span.choice-icon`,
    ]),
    `${NAV} .choice-cards button.choice-card.choice-card--on span.choice-check`,
    `${NAV} .side-nav-actions button.ui-btn.ui-btn--sm.ui-btn--block`,
    `${NAV} .side-nav-actions a.ui-btn.ui-btn--sm.ui-btn--block.ui-btn--sun`,
    `${NAV} .side-nav-section`,
  ],
  settings: [
    `${MODAL} .ta-modal-head h2.ta-modal-title`,
    `${MODAL} .ta-modal-head button.ui-chip`,
    `${MODAL} .ta-field .ui-label`,
    `${MODAL} .ta-field .ta-hint`,
    `${MODAL} .ta-field input.ui-input`,
    `${MODAL} .ta-field select.ui-select`,
    `${MODAL} .ta-field span.ta-range-value`,
    `${MODAL} .ta-field label.ta-toggle span.ta-toggle-label`,
    `${MODAL} .ta-field button.ui-btn`,
    `${MODAL} .ta-field button.ui-btn.ui-btn--sun.ui-btn--block`,
  ],
  mistakes: ['.celebration-mistakes .mistakes-list span.mistake-char'],
}

const measure = (theme: Theme, on: boolean, path: string) => {
  const el = build(theme, on, path)
  return { ratio: contrast(colorOf(el), backgroundOf(el)), opacity: opacityOf(el) }
}

describe('high contrast stylesheet scope', () => {
  const css = readStyle('high-contrast.css')

  it('AC-04 is imported last, after tokens.css stays first', () => {
    expect(imports[0]).toBe('tokens.css')
    expect(imports[imports.length - 1]).toBe('high-contrast.css')
  })

  it('AC-04 every selector needs the high contrast attribute', () => {
    const blocks = cssBlocks(css)
    expect(blocks.length).toBeGreaterThan(0)
    expect(css).not.toContain('@')
    for (const b of blocks) {
      for (const selector of b.selectors) expect(selector).toContain(ATTR)
    }
  })

  it('AC-04 the model still sees the faint colors when the mode is off', () => {
    const pending = measure('light', false, `${WORD} .word span.char.char--pending`)
    expect(pending.opacity).toBe(0.75)
    expect(measure('dark', false, `${KEYBOARD} .key.key--correct`).ratio).toBeLessThan(4.5)
  })
})

describe.each(THEMES)('high contrast %s', (theme) => {
  it.each(Object.entries(SURFACES))('AC-02 %s reaches 4.5:1 at full opacity', (_name, paths) => {
    for (const path of paths) {
      const { ratio, opacity } = measure(theme, true, path)
      expect(ratio, path).toBeGreaterThanOrEqual(4.5)
      expect(opacity, path).toBe(1)
    }
  })

  it('AC-02 the placeholder reaches 4.5:1 on the input', () => {
    const input = build(theme, true, `${MODAL} .ta-field input.ui-input`)
    expect(contrast(customProp(input, '--kr-fg-muted'), backgroundOf(input))).toBeGreaterThan(4.5)
  })

  it('AC-02 colors used while a letter animates reach 4.5:1', () => {
    const char = build(theme, true, `${WORD} .word span.char.char--correct[data-wfx=rainbow-wave]`)
    for (const name of ['--kr-play-deep', '--kr-success', '--fx-hue']) {
      expect(contrast(customProp(char, name), backgroundOf(char)), name).toBeGreaterThanOrEqual(4.5)
    }
    const hue = rules.find((r) => r.decls['--fx-hue'] && r.selector.includes(ATTR))
    expect(hue?.decls['--fx-hue']).toMatch(/!important$/)
  })

  it.each([undefined, ...SUPERS])('AC-03 letter states differ by shape, super %s', (mode) => {
    const word = mode ? `${WORD}[data-fx-super=${mode}]` : WORD
    const char = (state: string) => build(theme, true, `${word} .word span.char.char--${state}`)

    const active = char('active')
    const outline = computed(active, 'outline') ?? ''
    expect(outline).toMatch(/^3px solid #/)
    expect(contrast(outline.match(HEX)![0], customProp(active, '--kr-card'))).toBeGreaterThan(4.5)

    const wrong = char('wrong')
    expect(computed(wrong, 'text-decoration', 'text-decoration-color')).toMatch(/underline wavy/)
    expect(computed(wrong, 'outline')).toMatch(/^2px solid #/)

    const correct = char('correct')
    const line = computed(correct, 'text-decoration', 'text-decoration-color')
    expect(line).toBe('underline 3px solid currentColor')
    expect(computed(correct, 'background', 'background-image')).toBe('none')
    expect(computed(correct, 'outline')).toBeUndefined()
  })

  it('AC-02 keys keep the finger color strip and gain an outline', () => {
    const key = build(theme, true, `${KEYBOARD} .key.key--finger-left-index`)
    expect(computed(key, 'box-shadow')).toContain('inset 0 -4px 0 #66bb6a')
    expect(computed(key, 'outline')).toMatch(/^2px solid #/)
  })
})
