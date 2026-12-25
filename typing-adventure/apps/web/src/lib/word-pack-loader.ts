import type { GameState } from '@typing-adventure/game-engine'
import type { ApiResponse } from '@/lib/api/client'
import type { WordPackDetail, WordPackSummary } from '@/lib/api/wordpacks'

export type WordPackPick =
  | { status: 'loaded'; words: string[] }
  | { status: 'failed' }
  | { status: 'stale' }

export type RoundSnapshot = Pick<GameState, 'text' | 'totalKeystrokes'>

async function dataOrNull<T>(request: () => Promise<ApiResponse<T>>): Promise<T | null> {
  try {
    const res = await request()
    return res.success && res.data ? res.data : null
  } catch {
    return null
  }
}

export function createWordPackListLoader(fetchList: () => Promise<ApiResponse<WordPackSummary[]>>) {
  let current: Promise<WordPackSummary[] | null> | null = null

  return {
    load(): Promise<WordPackSummary[] | null> {
      current ??= dataOrNull(fetchList).then((packs) => {
        if (packs === null) current = null
        return packs
      })
      return current
    },
  }
}

export function createWordPackPicker(
  fetchPack: (id: string) => Promise<ApiResponse<WordPackDetail>>,
) {
  let turn = 0

  return {
    async pick(id: string): Promise<WordPackPick> {
      const mine = ++turn
      const pack = await dataOrNull(() => fetchPack(id))
      if (mine !== turn) return { status: 'stale' }
      if (!pack?.words?.length) return { status: 'failed' }
      return { status: 'loaded', words: pack.words }
    },
    cancel() {
      turn++
    },
  }
}

export function hasTypedSince(before: RoundSnapshot, now: RoundSnapshot): boolean {
  if (now.totalKeystrokes === 0) return false
  return now.text !== before.text || now.totalKeystrokes !== before.totalKeystrokes
}
