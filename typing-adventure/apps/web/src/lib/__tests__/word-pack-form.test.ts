import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  EMPTY_WORD_PACK_FORM,
  describeRejectedWords,
  saveWordPackForm,
  splitWords,
  toWordPackInput,
  type WordPackFormData,
} from '../word-pack-form'

const fetchMock = vi.fn<typeof fetch>()

const reply = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }))

const sent = () => {
  const [url, init] = fetchMock.mock.calls[0]
  return { url, method: init?.method, body: JSON.parse(init?.body as string) }
}

const form = (overrides: Partial<WordPackFormData> = {}): WordPackFormData => ({
  ...EMPTY_WORD_PACK_FORM,
  name: 'Animals',
  words: 'cat, dog',
  ...overrides,
})

beforeEach(() => {
  fetchMock.mockReset()
  reply({ success: true, data: { id: 'p1' } })
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('splitWords', () => {
  it('splits on commas and any newline, trims, lowercases and drops blanks', () => {
    expect(splitWords(' Cat, dog\r\nice cream\n\n,BIRD\rfox,')).toEqual([
      'cat',
      'dog',
      'ice cream',
      'bird',
      'fox',
    ])
    expect(splitWords(' ,\n')).toEqual([])
  })
})

describe('toWordPackInput', () => {
  it('AC-05 uses null for blank fields when editing and leaves them out when creating', () => {
    const blank = form({ description: '  ', category: '' })
    expect(toWordPackInput(blank, true)).toMatchObject({ description: null, category: null })
    const created = toWordPackInput(blank, false)
    expect(created.description).toBeUndefined()
    expect(created.category).toBeUndefined()
  })

  it('AC-05 keeps trimmed values', () => {
    const filled = form({ description: ' Farm ', category: ' animals ' })
    for (const editing of [true, false]) {
      expect(toWordPackInput(filled, editing)).toEqual({
        name: 'Animals',
        description: 'Farm',
        language: 'en',
        level: 'easy',
        category: 'animals',
        words: ['cat', 'dog'],
        isDefault: false,
      })
    }
  })
})

describe('describeRejectedWords', () => {
  const bad = (count: number) => Array.from({ length: count }, (_, i) => `bad${i + 1}`)

  it('AC-03 returns null when only duplicates are rejected', () => {
    expect(describeRejectedWords(['cat', 'dog', 'cat'])).toBeNull()
  })

  it('AC-03 lists up to ten words without a remainder', () => {
    expect(describeRejectedWords(['cat', ...bad(10)])).toBe(bad(10).join(', '))
  })

  it('AC-03 lists ten words and the number left over', () => {
    expect(describeRejectedWords(bad(13))).toBe(`${bad(10).join(', ')} and 3 more`)
  })

  it('AC-03 lists a repeated rejected word once', () => {
    expect(describeRejectedWords(['dog1', 'cat', 'dog1'])).toBe('dog1')
  })
})

describe('saveWordPackForm', () => {
  it('AC-02 creates with POST and reports success', async () => {
    expect(await saveWordPackForm(form(), null)).toEqual({ ok: true })
    expect(sent()).toEqual({
      url: '/api/wordpacks',
      method: 'POST',
      body: {
        name: 'Animals',
        language: 'en',
        level: 'easy',
        words: ['cat', 'dog'],
        isDefault: false,
      },
    })
  })

  it('AC-05 sends null for cleared fields with PUT', async () => {
    expect(await saveWordPackForm(form(), 'p1')).toEqual({ ok: true })
    expect(sent()).toMatchObject({
      url: '/api/wordpacks/p1',
      method: 'PUT',
      body: { description: null, category: null },
    })
  })

  it('AC-03 reports the rejected words but not duplicates', async () => {
    const error = '1 word(s) rejected by moderation'
    reply({ success: false, error }, 400)
    expect(await saveWordPackForm(form({ words: 'cat, dog1, cat' }), null)).toEqual({
      ok: false,
      error,
      rejectedWords: 'dog1',
    })
  })

  it('AC-01 reports other errors without rejected words', async () => {
    reply({ success: false, error: 'Failed to update word pack' }, 500)
    expect(await saveWordPackForm(form(), 'p1')).toEqual({
      ok: false,
      error: 'Failed to update word pack',
      rejectedWords: null,
    })
  })

  it('AC-01 falls back to a generic error', async () => {
    reply({ success: false }, 500)
    expect(await saveWordPackForm(form(), null)).toMatchObject({
      ok: false,
      error: 'Failed to save word pack',
    })
  })
})
