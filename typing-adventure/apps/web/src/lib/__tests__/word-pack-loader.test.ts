import { describe, expect, it, vi } from 'vitest'
import type { ApiResponse } from '@/lib/api/client'
import type { WordPackDetail, WordPackSummary } from '@/lib/api/wordpacks'
import { createWordPackListLoader, createWordPackPicker, hasTypedSince } from '../word-pack-loader'

const summary: WordPackSummary = {
  id: 'a',
  name: 'Animals',
  level: 'easy',
  category: null,
  isDefault: false,
  wordCount: 2,
}

const detail = (id: string, words: string[]): ApiResponse<WordPackDetail> => ({
  success: true,
  data: { id, name: id, level: 'easy', category: null, isDefault: false, words },
})

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

describe('createWordPackListLoader', () => {
  it('AC-02 shares one request between parallel and later loads', async () => {
    const fetchList = vi.fn(async () => ({ success: true, data: [summary] }))
    const loader = createWordPackListLoader(fetchList)
    const [first, second] = await Promise.all([loader.load(), loader.load()])
    expect(first).toEqual([summary])
    expect(second).toEqual([summary])
    expect(await loader.load()).toEqual([summary])
    expect(fetchList).toHaveBeenCalledTimes(1)
  })

  it('AC-02 keeps an empty list as a success', async () => {
    const fetchList = vi.fn(async () => ({ success: true, data: [] }))
    const loader = createWordPackListLoader(fetchList)
    expect(await loader.load()).toEqual([])
    await loader.load()
    expect(fetchList).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['an error response', async () => ({ success: false, error: 'Network error' })],
    ['missing data', async () => ({ success: true })],
    [
      'a rejected request',
      async () => {
        throw new Error('boom')
      },
    ],
  ])('AC-02 tries again after %s', async (_name, fail) => {
    const fetchList = vi
      .fn<() => Promise<ApiResponse<WordPackSummary[]>>>()
      .mockImplementationOnce(fail)
      .mockResolvedValue({ success: true, data: [summary] })
    const loader = createWordPackListLoader(fetchList)
    expect(await loader.load()).toBeNull()
    expect(await loader.load()).toEqual([summary])
    expect(fetchList).toHaveBeenCalledTimes(2)
  })
})

describe('createWordPackPicker', () => {
  it('AC-04 loads the words of the picked pack only', async () => {
    const fetchPack = vi.fn(async (id: string) => detail(id, ['zebra', 'koala']))
    const picker = createWordPackPicker(fetchPack)
    expect(await picker.pick('a')).toEqual({ status: 'loaded', words: ['zebra', 'koala'] })
    expect(fetchPack.mock.calls).toEqual([['a']])
  })

  it.each([
    ['success=false', async () => ({ success: false, error: 'Server error (500)' })],
    ['missing data', async () => ({ success: true })],
    ['no words', async () => detail('a', [])],
    [
      'a rejected request',
      async () => {
        throw new Error('boom')
      },
    ],
  ])('AC-05 fails on %s', async (_name, fetchPack) => {
    expect(await createWordPackPicker(fetchPack).pick('a')).toEqual({ status: 'failed' })
  })

  it('AC-06 a late answer is stale once another pack is picked', async () => {
    const a = deferred<ApiResponse<WordPackDetail>>()
    const b = deferred<ApiResponse<WordPackDetail>>()
    const picker = createWordPackPicker((id) => (id === 'a' ? a.promise : b.promise))
    const pickA = picker.pick('a')
    const pickB = picker.pick('b')
    b.resolve(detail('b', ['llama']))
    expect(await pickB).toEqual({ status: 'loaded', words: ['llama'] })
    a.resolve(detail('a', ['zebra']))
    expect(await pickA).toEqual({ status: 'stale' })
  })

  it('AC-06 cancel makes the waiting pick stale, even when it fails', async () => {
    const a = deferred<ApiResponse<WordPackDetail>>()
    const picker = createWordPackPicker(() => a.promise)
    const pick = picker.pick('a')
    picker.cancel()
    a.resolve({ success: false })
    expect(await pick).toEqual({ status: 'stale' })
  })
})

describe('hasTypedSince', () => {
  const at = (text: string, totalKeystrokes: number) => ({ text, totalKeystrokes })

  it.each([
    ['nothing changed on a fresh round', at('sun', 0), at('sun', 0), false],
    ['nothing changed on a started round', at('sun', 2), at('sun', 2), false],
    ['more keys in the same round', at('sun', 0), at('sun', 1), true],
    ['a new round without typing', at('sun', 2), at('moon', 0), false],
    ['a new round with as many keys', at('sun', 2), at('moon', 2), true],
    ['the same text restarted without typing', at('sun', 2), at('sun', 0), false],
  ])('AC-06 %s', (_name, before, now, expected) => {
    expect(hasTypedSince(before, now)).toBe(expected)
  })
})
