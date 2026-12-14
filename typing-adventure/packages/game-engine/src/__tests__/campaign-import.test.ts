import { describe, it, expect, beforeEach, vi } from 'vitest'

const loadModule = () => import('../campaign')

describe('AM-01 campaign module initialisation via await import()', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('AM-01 imports without throwing and exposes the tables', async () => {
    const mod = await loadModule()
    expect(Array.isArray(mod.CAMPAIGN_CHAPTERS)).toBe(true)
    expect(Array.isArray(mod.CAMPAIGN)).toBe(true)
    expect(mod.CAMPAIGN.length).toBeGreaterThan(mod.CAMPAIGN_CHAPTERS.length)
    expect(mod.CAMPAIGN_UNLOCK_STARS).toBe(2)
  })

  it('AM-01 starts on the home row with f and j', async () => {
    const { CAMPAIGN } = await loadModule()
    expect(CAMPAIGN[0].chapter).toBe('beach')
    expect([...CAMPAIGN[0].newKeys].sort().join('')).toBe('fj')
  })

  it('AM-01 ends in the sky chapter with a story', async () => {
    const { CAMPAIGN } = await loadModule()
    const last = CAMPAIGN[CAMPAIGN.length - 1]
    expect(last.chapter).toBe('sky')
    expect(typeof last.story).toBe('string')
  })
})
