import { describe, expect, it } from 'vitest'
import { mediaBlock, readStyle, ruleFor } from './css-helpers'

const certificate = mediaBlock(readStyle('certificate.css'), /print/)
const report = mediaBlock(readStyle('report.css'), /print/)

const hideSelector = (name: string) =>
  `body:has(.${name}) *:not(.${name}):not(.${name} *):not(:has(.${name}))`

describe('print rules', () => {
  it('AC-05 the report stylesheet is loaded', () => {
    expect(readStyle('globals.css')).toContain("@import './report.css';")
  })

  it.each([
    ['AC-06 certificate', certificate, 'certificate'],
    ['AC-05 report', report, 'progress-report'],
  ])('%s hides other content only on its own page', (_name, css, target) => {
    expect(ruleFor(css, hideSelector(target)).display).toBe('none')
    const hiding = css.match(/[^{}]+\{\s*display: none;\s*\}/g) ?? []
    for (const rule of hiding) {
      if (rule.includes('*:not(')) expect(rule.trim()).toMatch(/^body:has\(/)
    }
  })

  it('AC-06 the default page stays A4 landscape for the certificate', () => {
    expect(certificate).toMatch(/@page\s*\{\s*size: A4 landscape;\s*margin: 10mm;/)
    expect(ruleFor(certificate, '.certificate').width).toBe('277mm')
  })

  it('AC-05 the report uses its own A4 portrait page from the body down', () => {
    expect(report).toMatch(/@page progress-report\s*\{\s*size: A4 portrait;/)
    expect(report).not.toMatch(/@page\s*\{/)
    expect(ruleFor(report, 'body:has(.progress-report)')).toMatchObject({
      page: 'progress-report',
      background: '#fff',
      'min-height': '0',
    })
  })

  it('AC-05 the printed report is dark on white in every theme', () => {
    expect(ruleFor(report, '.progress-report')).toMatchObject({
      '--kr-card': '#fff',
      '--kr-fg': '#0f172a',
      background: '#fff',
      color: '#0f172a',
    })
  })
})
