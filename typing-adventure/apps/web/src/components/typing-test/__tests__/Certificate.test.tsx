import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { t } from '@typing-adventure/i18n'
import type { Lang } from '@typing-adventure/game-engine'
import { CertificateView } from '../Certificate'

const best = { tier: 'gold' as const, netWpm: 23, accuracy: 96, date: '2026-12-11' }

const render = (lang: Lang, over: Record<string, unknown> = {}) =>
  renderToStaticMarkup(
    <CertificateView lang={lang} name="Bé An" avatar="🦊" level="easy" best={best} {...over} />,
  )

const field = (html: string, name: string): string | null => {
  const m = html.match(new RegExp(`<([a-z0-9]+)[^>]*data-field="${name}"[^>]*>([\\s\\S]*?)</\\1>`))
  return m ? m[2].replace(/<[^>]+>/g, '').trim() : null
}

describe('CertificateView', () => {
  it('TC-07 shows name, avatar, date, level, net WPM, accuracy and tier', () => {
    const html = render('vi')
    expect(html).toContain('class="certificate')
    expect(field(html, 'name')).toContain('Bé An')
    expect(field(html, 'avatar')).toContain('🦊')
    expect(field(html, 'date')).toContain('2026-12-11')
    expect(field(html, 'level')).toContain(t('vi', 'lvEasy'))
    expect(field(html, 'netWpm')).toMatch(/\b23\b/)
    expect(field(html, 'accuracy')).toMatch(/\b96\b/)
    expect(field(html, 'tier')).toContain(t('vi', 'ttTierGold'))
    expect(html).toContain(t('vi', 'ttCertTitle'))
    expect(html).toContain(t('vi', 'ttPrint'))
  })

  it('TC-07 vi and en certificates use their own translated labels', () => {
    for (const key of [
      'ttCertTitle',
      'ttTierGold',
      'ttTierSilver',
      'ttTierBronze',
      'ttPrint',
    ] as const) {
      expect(t('vi', key)).not.toBe(key)
      expect(t('en', key)).not.toBe(key)
      expect(t('en', key)).not.toBe(t('vi', key))
    }
    const en = render('en')
    expect(en).toContain(t('en', 'ttCertTitle'))
    expect(en).not.toContain(t('vi', 'ttCertTitle'))
    expect(field(en, 'tier')).toContain(t('en', 'ttTierGold'))
    expect(field(en, 'level')).toContain(t('en', 'lvEasy'))
  })

  it('TC-07 tier label follows the stored tier', () => {
    const silver = render('en', { best: { ...best, tier: 'silver' } })
    expect(field(silver, 'tier')).toContain(t('en', 'ttTierSilver'))
    const bronze = render('vi', { level: 'hard', best: { ...best, tier: 'bronze' } })
    expect(field(bronze, 'tier')).toContain(t('vi', 'ttTierBronze'))
    expect(field(bronze, 'level')).toContain(t('vi', 'lvHard'))
  })

  it('TC-07 empty name falls back to the default label', () => {
    expect(t('vi', 'ttDefaultName')).not.toBe('ttDefaultName')
    const html = render('vi', { name: '   ' })
    expect(field(html, 'name')).toBe(t('vi', 'ttDefaultName'))
  })

  it('TC-07 without a best result shows only the no-certificate message', () => {
    expect(t('en', 'ttNoCert')).not.toBe('ttNoCert')
    const html = render('en', { best: null })
    expect(html).toContain(t('en', 'ttNoCert'))
    expect(html).not.toContain(t('en', 'ttPrint'))
    expect(html).not.toContain(t('en', 'ttCertTitle'))
    expect(html).not.toContain('data-field="netWpm"')
  })
})
