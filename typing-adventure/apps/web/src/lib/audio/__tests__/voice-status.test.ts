import { afterEach, describe, expect, it, vi } from 'vitest'
import { SpeechEngine, getVoiceStatus, subscribeVoices } from '../speech-engine'

class FakeUtterance {
  lang = ''
  rate = 1
  pitch = 1
  voice: unknown = null
  constructor(public text: string) {}
}

function stubSpeech(initial: string[]) {
  let langs = initial
  const listeners = new Set<() => void>()
  const spoken: FakeUtterance[] = []
  const synth = {
    getVoices: () => langs.map((lang) => ({ lang, localService: true })),
    addEventListener: (_type: string, cb: () => void) => void listeners.add(cb),
    removeEventListener: (_type: string, cb: () => void) => void listeners.delete(cb),
    speak: (u: FakeUtterance) => void spoken.push(u),
    cancel: vi.fn(),
  }
  vi.stubGlobal('window', { speechSynthesis: synth, SpeechSynthesisUtterance: FakeUtterance })
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
  return {
    synth,
    spoken,
    listeners,
    setVoices: (next: string[]) => {
      langs = next
    },
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('getVoiceStatus', () => {
  it('AC-05 is unsupported without a window, a synthesizer or an utterance class', () => {
    expect(getVoiceStatus('vi')).toBe('unsupported')
    vi.stubGlobal('window', {})
    expect(getVoiceStatus('vi')).toBe('unsupported')
    vi.stubGlobal('window', { speechSynthesis: { getVoices: () => [{ lang: 'vi-VN' }] } })
    expect(getVoiceStatus('vi')).toBe('unsupported')
  })

  it.each([
    ['vi', ['vi-VN'], 'ready'],
    ['vi', ['VI_vn'], 'ready'],
    ['en', ['fr-FR', 'en-GB'], 'ready'],
    ['vi', ['en-US'], 'missing'],
    ['en', ['fr-FR', 'vi-VN'], 'missing'],
    ['vi', [], 'missing'],
  ] as const)('AC-05 %s with voices %j is %s', (lang, voices, status) => {
    stubSpeech([...voices])
    expect(getVoiceStatus(lang)).toBe(status)
  })

  it('AC-05 asks for the voices every time', () => {
    const speech = stubSpeech([])
    expect(getVoiceStatus('vi')).toBe('missing')
    speech.setVoices(['vi-VN'])
    expect(getVoiceStatus('vi')).toBe('ready')
  })
})

describe('subscribeVoices', () => {
  it('AC-05 listens until it is cancelled', () => {
    const { listeners } = stubSpeech([])
    const cb = vi.fn()
    const stop = subscribeVoices(cb)
    listeners.forEach((l) => l())
    expect(cb).toHaveBeenCalledTimes(1)
    stop()
    expect(listeners.size).toBe(0)
  })

  it('AC-05 is harmless when the API is missing or has no events', () => {
    expect(() => subscribeVoices(() => {})()).not.toThrow()
    vi.stubGlobal('window', {})
    expect(() => subscribeVoices(() => {})()).not.toThrow()
    vi.stubGlobal('window', { speechSynthesis: { getVoices: () => [] } })
    expect(() => subscribeVoices(() => {})()).not.toThrow()
  })
})

describe('SpeechEngine.speakGuide', () => {
  it('AC-03 cancels the old sentence and speaks one in the chosen language', () => {
    const { synth, spoken } = stubSpeech(['vi-VN', 'en-US'])
    const engine = new SpeechEngine()
    engine.speakGuide('Phím f', 'vi')
    expect(synth.cancel).toHaveBeenCalledTimes(1)
    expect(spoken.map((u) => [u.text, u.lang])).toEqual([['Phím f', 'vi-VN']])
  })

  it('AC-05 uses a voice that arrived after the engine was built', () => {
    const { spoken, setVoices } = stubSpeech([])
    const engine = new SpeechEngine()
    setVoices(['vi-VN'])
    engine.speakGuide('Phím f', 'vi')
    expect(spoken).toHaveLength(1)
    expect(spoken[0].voice).toMatchObject({ lang: 'vi-VN' })
  })

  it('AC-05 stays silent without a matching voice', () => {
    const { spoken } = stubSpeech(['fr-FR'])
    const engine = new SpeechEngine()
    engine.speakGuide('Phím f', 'vi')
    engine.speakGuide('f key', 'en')
    expect(spoken).toEqual([])
  })

  it('AC-04 letters still fall back to any voice', () => {
    const { spoken } = stubSpeech(['fr-FR'])
    new SpeechEngine().speakLetter('f')
    expect(spoken.map((u) => u.text)).toEqual(['f'])
  })
})
