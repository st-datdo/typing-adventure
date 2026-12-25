import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  LESSONS,
  computeWordBoundaries,
  createInitialState,
  getKeyGuide,
} from '@typing-adventure/game-engine'
import type { GameState, Lang } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'
import { HandGuide } from '../HandGuide'
import { ImeNotice } from '../ImeNotice'
import { Keyboard } from '../Keyboard'
import { LessonIntro } from '../LessonIntro'
import { TelexPrompt } from '../TelexPrompt'

const noop = () => {}
const indexOf = (id: string) => LESSONS.findIndex((l) => l.id === id)

const stateAt = (currentIndex: number, over: Partial<GameState> = {}): GameState => {
  const text = 'tieengs vieetj'
  return {
    ...createInitialState('lesson', 'easy', 2, indexOf('telex-words')),
    text,
    wordBoundaries: computeWordBoundaries(text),
    currentIndex,
    ...over,
  }
}

const wordOf = (html: string) => html.match(/class="telex-word"[^>]*>([^<]*)</)?.[1]
const keysOf = (html: string) =>
  [...html.matchAll(/<kbd[^>]*class="telex-key[^"]*"[^>]*data-key="([^"]*)"/g)].map((m) => m[1])
const activeOf = (html: string) =>
  [...html.matchAll(/class="telex-key telex-key--active"[^>]*data-key="([^"]*)"/g)].map((m) => m[1])
const highlighted = (html: string) =>
  [...html.matchAll(/class="[^"]*key--highlight[^"]*"[^>]*data-key="([^"]*)"/g)].map((m) => m[1])
const activeFingers = (html: string) =>
  [...html.matchAll(/id="finger-([^"]+)"[^>]*class="[^"]*finger--active/g)].map((m) => m[1])

describe('TelexPrompt', () => {
  it.each([0, 3, 6, 7, 8, 13])(
    'TLX-03 at index %i the prompt, keyboard and hand point at the same key',
    (index) => {
      const gameState = stateAt(index)
      const expected = gameState.text[index]
      const html = renderToStaticMarkup(<TelexPrompt gameState={gameState} />)
      expect(wordOf(html)).toBe(index <= 7 ? 'tiếng' : 'việt')
      expect(keysOf(html).join('')).toBe(index <= 7 ? 'tieengs ' : 'vieetj')
      expect(activeOf(html)).toEqual([expected])
      expect(
        highlighted(renderToStaticMarkup(<Keyboard gameState={gameState} onKeyClick={noop} />)),
      ).toEqual([expected])
      const finger = getKeyGuide(expected)!.finger
      expect(activeFingers(renderToStaticMarkup(<HandGuide gameState={gameState} />))).toEqual(
        finger === 'thumb' ? ['thumb-left', 'thumb-right'] : [finger],
      )
    },
  )

  it('TLX-03 marks no next key while a mistake must be erased first', () => {
    const gameState = stateAt(2, { errorMode: 'fix1', wrongIndices: [1] })
    const html = renderToStaticMarkup(<TelexPrompt gameState={gameState} />)
    expect(wordOf(html)).toBe('tiếng')
    expect(activeOf(html)).toEqual([])
  })

  it('TLX-03 renders nothing in a normal lesson', () => {
    const gameState = createInitialState('lesson', 'easy', 5, 0)
    expect(renderToStaticMarkup(<TelexPrompt gameState={gameState} />)).toBe('')
  })
})

describe('Telex LessonIntro', () => {
  const rulesOf = (html: string) =>
    [...html.matchAll(/<li[^>]*class="telex-rule"[^>]*>([\s\S]*?)<\/li>/g)].map((m) =>
      m[1].replace(/<[^>]*>/g, ''),
    )
  const render = (lang: Lang, index: number) =>
    renderToStaticMarkup(<LessonIntro lang={lang} lessonIndex={index} onStart={noop} />)

  it.each(['vi', 'en'] as const)('TLX-06 shows the rules and the IME reminder (%s)', (lang) => {
    const letters = render(lang, indexOf('telex-letters'))
    const tones = render(lang, indexOf('telex-tones'))
    const words = render(lang, indexOf('telex-words'))
    expect(rulesOf(letters)).toEqual([
      'aa → â',
      'aw → ă',
      'ee → ê',
      'oo → ô',
      'ow → ơ',
      'uw → ư',
      'dd → đ',
    ])
    expect(rulesOf(tones)).toEqual(['as → á', 'af → à', 'ar → ả', 'ax → ã', 'aj → ạ'])
    expect(rulesOf(words)).toEqual([])
    expect(letters).toContain(t(lang, 'lessonGuideTelexLetters'))
    expect(tones).toContain(t(lang, 'lessonGuideTelexTones'))
    expect(words).toContain(t(lang, 'lessonGuideTelexWords'))
    for (const html of [letters, tones, words]) {
      expect(html).toContain(t(lang, 'telexTurnOffIme'))
      expect(html).toContain(t(lang, 'introStart'))
    }
    expect(render(lang, 0)).not.toContain(t(lang, 'telexTurnOffIme'))
  })
})

describe('ImeNotice', () => {
  it.each(['vi', 'en'] as const)('TLX-05 explains how to turn the IME off (%s)', (lang) => {
    const html = renderToStaticMarkup(<ImeNotice lang={lang} onDone={noop} />)
    for (const key of [
      'imeNoticeTitle',
      'imeNoticeBody',
      'imeNoticeStepWindows',
      'imeNoticeStepMac',
      'imeNoticeDone',
    ] as const) {
      expect(html).toContain(t(lang, key))
    }
  })
})
