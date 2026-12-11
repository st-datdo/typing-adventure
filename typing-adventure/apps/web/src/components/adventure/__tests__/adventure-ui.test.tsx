import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { CAMPAIGN, CAMPAIGN_CHAPTERS, getCampaignViews } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'
import type { TranslationKey } from '@typing-adventure/i18n'
import { AdventureMap } from '../AdventureMap'

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

const views = getCampaignViews({ [CAMPAIGN[0].id]: 3 })
const render = (lang: 'vi' | 'en') =>
  renderToStaticMarkup(<AdventureMap views={views} lang={lang} onPlay={() => {}} />)
const html = render('vi')
const buttons = html.match(/<button[^>]*>/g) ?? []
const stageButtons = buttons.filter((b) => b.includes('adv-stage--'))
const storyStages = CAMPAIGN.filter((s) => s.story !== undefined)

describe('AM-07 AdventureMap', () => {
  it('AM-07 renders one region per chapter in order', () => {
    const regions = [...html.matchAll(/data-chapter="([a-z]+)"/g)].map((m) => m[1])
    expect(regions).toEqual(CAMPAIGN_CHAPTERS.map((c) => c.id))
  })

  it('AM-07 shows chapter titles from i18n', () => {
    for (const chapter of CAMPAIGN_CHAPTERS) {
      const title = t('vi', chapter.titleKey as TranslationKey)
      expect(title).not.toBe(chapter.titleKey)
      expect(html).toContain(esc(title))
    }
  })

  it('AM-07 renders a button per stage with its status class', () => {
    expect(stageButtons).toHaveLength(CAMPAIGN.length)
    expect(stageButtons.filter((b) => b.includes('adv-stage--done'))).toHaveLength(1)
    expect(stageButtons.filter((b) => b.includes('adv-stage--current'))).toHaveLength(1)
    expect(stageButtons.filter((b) => b.includes('adv-stage--locked'))).toHaveLength(
      CAMPAIGN.length - 2,
    )
  })

  it('AM-07 locked stages are disabled, open stages are not', () => {
    for (const b of stageButtons) {
      if (b.includes('adv-stage--locked')) expect(b).toMatch(/\sdisabled=""/)
      else expect(b).not.toMatch(/\sdisabled=""/)
    }
  })

  it('AM-07 story stages show their title in the chosen language', () => {
    const en = render('en')
    for (const stage of storyStages) {
      const key = stage.titleKey as TranslationKey
      expect(t('vi', key)).not.toBe(stage.titleKey)
      expect(html).toContain(esc(t('vi', key)))
      expect(en).toContain(esc(t('en', key)))
    }
  })
})
