import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

class Utterance {
  lang = ''
  constructor(public text: string) {}
}

let contexts: { state: string }[] = []
let initialState = 'running'
let resumed = 0
let oscillators = 0

const speak = vi.fn()
const addEventListener = vi.fn()

const param = () => ({ setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} })

class FakeAudioContext {
  currentTime = 0
  destination = {}
  state = initialState
  constructor() {
    contexts.push(this)
  }
  resume() {
    resumed++
    return Promise.resolve()
  }
  createOscillator() {
    oscillators++
    return {
      type: 'sine',
      frequency: param(),
      connect: () => {},
      start: () => {},
      stop: () => {},
    }
  }
  createGain() {
    return { gain: param(), connect: () => {} }
  }
}

async function load() {
  const { useSound } = await import('@/hooks/useSound')
  const { useSpeech } = await import('@/hooks/useSpeech')
  const { useLittleVoice } = await import('@/hooks/useLittleVoice')
  const { useSettingsStore } = await import('@/stores/settings-store')
  const { SoundEngine } = await import('../sound-engine')
  return { useSound, useSpeech, useLittleVoice, useSettingsStore, SoundEngine }
}

function renderHook<T>(useHook: () => T): T {
  const result: { current?: T } = {}
  function Probe() {
    result.current = useHook()
    return null
  }
  renderToStaticMarkup(<Probe />)
  return result.current as T
}

const voicesListeners = () =>
  addEventListener.mock.calls.filter(([type]) => type === 'voiceschanged').length

beforeEach(() => {
  vi.resetModules()
  contexts = []
  initialState = 'running'
  resumed = 0
  oscillators = 0
  speak.mockReset()
  addEventListener.mockReset()
  const speechSynthesis = {
    getVoices: () => [
      { lang: 'vi-VN', localService: true },
      { lang: 'en-US', localService: true },
    ],
    speak,
    cancel: () => {},
    addEventListener,
    removeEventListener: () => {},
  }
  const saved = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  })
  vi.stubGlobal('window', {
    AudioContext: FakeAudioContext,
    speechSynthesis,
    SpeechSynthesisUtterance: Utterance,
  })
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async () => ({}) })),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('shared audio engines', () => {
  it('creates nothing while the hooks are only imported', async () => {
    await load()
    expect(contexts).toHaveLength(0)
    expect(voicesListeners()).toBe(0)
  })

  it('AC-01 five useSound instances play through one AudioContext', async () => {
    const { useSound } = await load()
    for (let i = 1; i <= 5; i++) {
      renderHook(useSound).playClick()
      expect(oscillators).toBe(i)
    }
    expect(contexts).toHaveLength(1)
  })

  it('AC-02 five useSpeech instances speak with one voiceschanged listener', async () => {
    const { useSpeech } = await load()
    for (let i = 1; i <= 5; i++) {
      renderHook(useSpeech).speakLetter('a')
      expect(speak).toHaveBeenCalledTimes(i)
    }
    expect(voicesListeners()).toBe(1)
  })

  it('AC-03 useSound and useLittleVoice share one AudioContext', async () => {
    const { useSound, useLittleVoice } = await load()
    renderHook(useSound).playClick()
    renderHook(useLittleVoice).sound('click')
    expect(oscillators).toBe(2)
    expect(contexts).toHaveLength(1)
  })

  it('AC-03 useSpeech and useLittleVoice share one voiceschanged listener', async () => {
    const { useSpeech, useLittleVoice } = await load()
    renderHook(useSpeech).speakLetter('a')
    expect(renderHook(useLittleVoice).hasViVoice()).toBe(true)
    expect(voicesListeners()).toBe(1)
  })

  it('AC-04 the sound setting applies to the next sound without mounting again', async () => {
    const { useSound, useLittleVoice, useSettingsStore } = await load()
    const game = renderHook(useSound)
    const little = renderHook(useLittleVoice)
    const playAll = () => {
      game.play('click')
      game.playStep(1)
      little.sound('click')
      little.note('a')
    }
    playAll()
    const audible = oscillators
    expect(audible).toBeGreaterThan(0)

    useSettingsStore.setState({ soundEnabled: false })
    playAll()
    expect(oscillators).toBe(audible)

    useSettingsStore.setState({ soundEnabled: true })
    game.play('click')
    expect(oscillators).toBe(audible + 1)
    little.sound('click')
    expect(oscillators).toBe(audible + 2)
  })
})

describe('AudioContext recovery', () => {
  it.each(['suspended', 'interrupted'])('AC-05 init resumes a %s context', async (state) => {
    const { SoundEngine } = await load()
    const engine = new SoundEngine()
    engine.init()
    expect(resumed).toBe(0)
    contexts[0].state = state
    engine.init()
    expect(resumed).toBe(1)
    expect(contexts).toHaveLength(1)
  })

  it('AC-05 init leaves a running context alone', async () => {
    const { SoundEngine } = await load()
    const engine = new SoundEngine()
    engine.init()
    engine.init()
    expect(resumed).toBe(0)
    expect(contexts).toHaveLength(1)
  })

  it('AC-05 a closed context is replaced and plays again', async () => {
    const { useSound } = await load()
    const { playClick } = renderHook(useSound)
    playClick()
    contexts[0].state = 'closed'
    playClick()
    expect(contexts).toHaveLength(2)
    expect(resumed).toBe(0)
    expect(oscillators).toBe(2)
  })
})
