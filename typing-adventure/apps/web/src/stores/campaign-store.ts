'use client'

import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { normalizeChildProgress, recordCampaignStars } from '@typing-adventure/game-engine'
import type { CampaignProgress } from '@typing-adventure/game-engine'

interface CampaignData {
  stars: CampaignProgress
  updatedAt: number
}

interface CampaignActions {
  recordStars: (stageId: string, stars: number) => { newBest: boolean }
  applySaved: (saved: CampaignProgress, updatedAt: number) => void
}

export const useCampaignStore = create<CampaignData & CampaignActions>()(
  persist(
    (set, get) => ({
      stars: {},
      updatedAt: 0,
      recordStars: (stageId, stars) => {
        const current = get().stars
        const next = recordCampaignStars(current, stageId, stars)
        if (next === current) return { newBest: false }
        set({ stars: next, updatedAt: Date.now() })
        return { newBest: true }
      },
      applySaved: (saved, updatedAt) => set({ stars: saved, updatedAt }),
    }),
    {
      name: 'typingAdventure_campaign',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ stars, updatedAt }) => ({ stars, updatedAt }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<CampaignData>
        return {
          ...current,
          stars: normalizeChildProgress({ campaign: p.stars }).campaign,
          updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : 0,
        }
      },
    },
  ),
)
