import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SpeechEngine } from '../speech-engine'
import { createSpeechGate } from '../speech-gate'

class Utterance {
  lang = ''
  constructor(public text: string) {}
}

const speak = vi.fn<(utterance: Utterance) => void>()
const cancel = vi.fn()
let enabled = true

const spoken = () => speak.mock.calls.map(([{ text, lang }]) => ({ text, lang }))

function createGate() {
  const engine = new SpeechEngine()
  return createSpeechGate(
    () => engine,
    () => enabled,
  )
}

beforeEach(() => {
  enabled = true
  speak.mockReset()
  cancel.mockReset()
  const speechSynthesis = {
    getVoices: () => [
      { lang: 'vi-VN', localService: true },
      { lang: 'en-US', localService: true },
    ],
    speak,
    cancel,
  }
  vi.stubGlobal('window', { speechSynthesis })
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createSpeechGate', () => {
  it('AC-01 stays silent while sound is off', () => {
    enabled = false
    const gate = createGate()
    gate.speakLetter('a')
    gate.speakWord('cat')
    gate.speakWord('mèo', 'vi')
    expect(speak).not.toHaveBeenCalled()
  })

  it('AC-02 reads letters and words while sound is on', () => {
    const gate = createGate()
    gate.speakLetter('a')
    gate.speakWord('cat')
    gate.speakWord('mèo', 'vi')
    expect(spoken()).toEqual([
      { text: 'a', lang: 'en-US' },
      { text: 'cat', lang: 'en-US' },
      { text: 'mèo', lang: 'vi-VN' },
    ])
  })

  it('AC-03 sync cancels the current speech when sound is off', () => {
    const gate = createGate()
    enabled = false
    gate.sync()
    expect(cancel).toHaveBeenCalledTimes(1)
    expect(speak).not.toHaveBeenCalled()
  })

  it('AC-03 sync does nothing when sound is on', () => {
    createGate().sync()
    expect(cancel).not.toHaveBeenCalled()
    expect(speak).not.toHaveBeenCalled()
  })

  it('AC-04 follows the setting when it is turned off and on again', () => {
    const gate = createGate()
    gate.speakLetter('a')
    enabled = false
    gate.speakLetter('b')
    enabled = true
    gate.speakLetter('c')
    expect(spoken().map(({ text }) => text)).toEqual(['a', 'c'])
  })

  it.each([true, false])('cancel always reaches the engine, sound on: %s', (on) => {
    enabled = on
    createGate().cancel()
    expect(cancel).toHaveBeenCalledTimes(1)
  })
})
