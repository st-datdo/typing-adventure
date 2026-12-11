import { describe, it, expect } from 'vitest'
import {
  CAMPAIGN,
  CAMPAIGN_CHAPTERS,
  CAMPAIGN_UNLOCK_STARS,
  createCampaignState,
  generateCampaignWords,
  getCampaignViews,
  isCampaignStageId,
  recordCampaignStars,
} from '../campaign'
import { computeWordBoundaries } from '../engine'
import type { CampaignProgress } from '../types'

function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const practiceStages = CAMPAIGN.filter((s) => s.story === undefined)
const storyStages = CAMPAIGN.filter((s) => s.story !== undefined)
const ids = CAMPAIGN.map((s) => s.id)

describe('AM-01 campaign data', () => {
  it('AM-01 has the five chapters in order with unique ids and title keys', () => {
    expect(CAMPAIGN_CHAPTERS.length).toBeGreaterThanOrEqual(5)
    expect(CAMPAIGN_CHAPTERS.slice(0, 5).map((c) => c.id)).toEqual([
      'beach',
      'forest',
      'mountain',
      'castle',
      'sky',
    ])
    expect(new Set(CAMPAIGN_CHAPTERS.map((c) => c.id)).size).toBe(CAMPAIGN_CHAPTERS.length)
    for (const chapter of CAMPAIGN_CHAPTERS) {
      expect(chapter.titleKey.length).toBeGreaterThan(0)
    }
  })

  it('AM-01 has unique stage ids and every stage belongs to a known chapter, chapters contiguous in order', () => {
    expect(new Set(ids).size).toBe(ids.length)
    const chapterOrder = CAMPAIGN_CHAPTERS.map((c) => c.id)
    const seen = CAMPAIGN.map((s) => s.chapter).filter((c, i, arr) => i === 0 || arr[i - 1] !== c)
    expect(seen).toEqual(chapterOrder)
  })

  it('AM-01 keys are cumulative and newKeys are a subset of keys', () => {
    for (let i = 0; i < CAMPAIGN.length; i++) {
      const stage = CAMPAIGN[i]
      for (const ch of stage.newKeys) expect(stage.keys).toContain(ch)
      if (i > 0) {
        for (const ch of CAMPAIGN[i - 1].keys) expect(stage.keys).toContain(ch)
      }
    }
  })

  it('AM-01 every practice stage introduces keys not seen in the previous stage', () => {
    for (const stage of practiceStages) {
      const i = CAMPAIGN.indexOf(stage)
      const prevKeys = i > 0 ? CAMPAIGN[i - 1].keys : ''
      expect(stage.newKeys.length).toBeGreaterThan(0)
      for (const ch of stage.newKeys) expect(prevKeys).not.toContain(ch)
    }
  })

  it('AM-01 the final stage covers letters, digits, capitals and . , ! ?', () => {
    const finalKeys = CAMPAIGN[CAMPAIGN.length - 1].keys
    const required = 'abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.,!?'
    for (const ch of required) expect(finalKeys).toContain(ch)
  })

  it('AM-01 the last stage of every chapter is a story typed only with its unlocked keys', () => {
    for (const chapter of CAMPAIGN_CHAPTERS) {
      const stages = CAMPAIGN.filter((s) => s.chapter === chapter.id)
      const last = stages[stages.length - 1]
      expect(last.story).toBeDefined()
      expect(last.story!.trim().length).toBeGreaterThan(0)
      expect(last.titleKey).toBeDefined()
      for (const ch of last.story!) {
        expect(ch === ' ' || last.keys.includes(ch)).toBe(true)
      }
    }
    expect(storyStages.length).toBe(CAMPAIGN_CHAPTERS.length)
  })

  it('AM-01 isCampaignStageId accepts real ids only', () => {
    for (const id of ids) expect(isCampaignStageId(id)).toBe(true)
    expect(isCampaignStageId('nope')).toBe(false)
    expect(isCampaignStageId('')).toBe(false)
  })
})

describe('AM-02 generateCampaignWords', () => {
  it.each(practiceStages.map((s) => [s.id, s] as const))(
    'AM-02 stage %s returns count words using only unlocked keys, half with a new key',
    (_id, stage) => {
      const count = 12
      const words = generateCampaignWords(stage, count, seeded(7))
      expect(words).toHaveLength(count)
      for (const word of words) {
        expect(word.length).toBeGreaterThan(0)
        expect(word).not.toMatch(/\s/)
        for (const ch of word) expect(stage.keys).toContain(ch)
      }
      const withNew = words.filter((w) => [...w].some((ch) => stage.newKeys.includes(ch)))
      expect(withNew.length).toBeGreaterThanOrEqual(Math.ceil(count / 2))
    },
  )

  it('AM-02 is deterministic for the same random sequence', () => {
    for (const stage of practiceStages) {
      expect(generateCampaignWords(stage, 10, seeded(42))).toEqual(
        generateCampaignWords(stage, 10, seeded(42)),
      )
    }
  })

  it('AM-02 odd counts still need at least half the words with a new key', () => {
    const stage = practiceStages[0]
    const words = generateCampaignWords(stage, 5, seeded(3))
    expect(words).toHaveLength(5)
    const withNew = words.filter((w) => [...w].some((ch) => stage.newKeys.includes(ch)))
    expect(withNew.length).toBeGreaterThanOrEqual(3)
  })
})

describe('AM-03 createCampaignState', () => {
  it('AM-03 a story stage types the exact story text', () => {
    for (const stage of storyStages) {
      const state = createCampaignState(stage.id, 10, seeded(1))
      expect(state.text).toBe(stage.story)
      expect(state.gameMode).toBe('lesson')
      expect(state.level).toBe('easy')
      expect(state.wordBoundaries).toEqual(computeWordBoundaries(stage.story!))
      expect(state.currentIndex).toBe(0)
      expect(state.isFinished).toBe(false)
    }
  })

  it('AM-03 a practice stage types the generated words joined by spaces', () => {
    const stage = practiceStages[1]
    const state = createCampaignState(stage.id, 8, seeded(9))
    const expected = generateCampaignWords(stage, 8, seeded(9)).join(' ')
    expect(state.text).toBe(expected)
    expect(state.gameMode).toBe('lesson')
    expect(state.level).toBe('easy')
    expect(state.wordBoundaries).toEqual(computeWordBoundaries(expected))
    expect(state.wordBoundaries).toHaveLength(8)
  })

  it('AM-03 an unknown stage id falls back to the first stage', () => {
    const state = createCampaignState('missing', 6, seeded(5))
    expect(state.text).toBe(generateCampaignWords(CAMPAIGN[0], 6, seeded(5)).join(' '))
  })
})

describe('AM-04 getCampaignViews', () => {
  it('AM-04 starts on the first stage with everything else locked', () => {
    const views = getCampaignViews({})
    expect(views).toHaveLength(CAMPAIGN.length)
    expect(views[0].status).toBe('current')
    expect(views.slice(1).every((v) => v.status === 'locked')).toBe(true)
    expect(views.every((v) => v.stars === 0)).toBe(true)
    expect(views.map((v) => v.stage.id)).toEqual(ids)
  })

  it('AM-04 unlock threshold is two stars', () => {
    expect(CAMPAIGN_UNLOCK_STARS).toBe(2)
  })

  it('AM-04 stages with enough stars are done and the next one is current', () => {
    const views = getCampaignViews({ [ids[0]]: 2, [ids[1]]: 3 })
    expect(views.slice(0, 4).map((v) => v.status)).toEqual(['done', 'done', 'current', 'locked'])
    expect(views[0].stars).toBe(2)
    expect(views[1].stars).toBe(3)
  })

  it('AM-04 one star keeps the stage current', () => {
    const views = getCampaignViews({ [ids[0]]: 1 })
    expect(views[0].status).toBe('current')
    expect(views[0].stars).toBe(1)
    expect(views[1].status).toBe('locked')
  })

  it('AM-04 stars after the first unfinished stage stay locked', () => {
    const views = getCampaignViews({ [ids[1]]: 3 })
    expect(views[0].status).toBe('current')
    expect(views[1].status).toBe('locked')
    expect(views[1].stars).toBe(3)
  })

  it('AM-04 everything done when every stage has two stars', () => {
    const all = Object.fromEntries(ids.map((id) => [id, 2]))
    expect(getCampaignViews(all).every((v) => v.status === 'done')).toBe(true)
  })
})

describe('AM-05 recordCampaignStars', () => {
  it('AM-05 records stars on the current stage without mutating input', () => {
    const before: CampaignProgress = {}
    const after = recordCampaignStars(before, ids[0], 2)
    expect(after).toEqual({ [ids[0]]: 2 })
    expect(before).toEqual({})
  })

  it('AM-05 keeps the best stars', () => {
    expect(recordCampaignStars({ [ids[0]]: 3 }, ids[0], 1)[ids[0]]).toBe(3)
    expect(recordCampaignStars({ [ids[0]]: 2 }, ids[0], 3)[ids[0]]).toBe(3)
  })

  it('AM-05 floors and clamps stars to 0..3', () => {
    expect(recordCampaignStars({}, ids[0], 2.7)[ids[0]]).toBe(2)
    expect(recordCampaignStars({}, ids[0], 5)[ids[0]]).toBe(3)
    expect(recordCampaignStars({}, ids[0], -1)[ids[0]] ?? 0).toBe(0)
  })

  it('AM-05 unknown or locked stages leave progress untouched', () => {
    const progress: CampaignProgress = { [ids[0]]: 1 }
    expect(recordCampaignStars(progress, 'nope', 3)).toBe(progress)
    expect(recordCampaignStars(progress, ids[2], 3)).toBe(progress)
  })

  it('AM-05 the stage after a finished one can be recorded', () => {
    const after = recordCampaignStars({ [ids[0]]: 2 }, ids[1], 2)
    expect(after).toEqual({ [ids[0]]: 2, [ids[1]]: 2 })
  })
})
