import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { LESSONS, createInitialState } from '@typing-adventure/game-engine'
import type { GameMode, GameResult, Lang } from '@typing-adventure/game-engine'
import { t, tReplace } from '@typing-adventure/i18n'
import { lessonLabel } from '@/lib/lesson-label'
import { CelebrationModal } from '../CelebrationModal'
import { LessonIntro } from '../LessonIntro'

const settings = vi.hoisted(() => ({ lang: 'vi' as 'vi' | 'en' }))

vi.mock('@/stores/settings-store', async (importOriginal) => {
  const { useSettingsStore } = await importOriginal<typeof import('@/stores/settings-store')>()
  type Settings = ReturnType<typeof useSettingsStore.getState>
  return {
    useSettingsStore: <T,>(selector: (s: Settings) => T) =>
      selector({ ...useSettingsStore.getState(), lang: settings.lang }),
  }
})

const LANGS: Lang[] = ['vi', 'en']
const noop = () => {}

beforeEach(() => {
  settings.lang = 'vi'
})

describe('LessonIntro goal', () => {
  const intro = (lang: Lang, minAccuracy?: number) =>
    renderToStaticMarkup(
      <LessonIntro lang={lang} lessonIndex={1} minAccuracy={minAccuracy} onStart={noop} />,
    )

  it.each(LANGS)('AC-04 shows the goal before the start button (%s)', (lang) => {
    const html = intro(lang, 90)
    const text = tReplace(lang, 'introAccuracyGoal', 90)
    expect(text).toContain('90%')
    expect(html).toContain(text)
    expect(html.indexOf(text)).toBeLessThan(html.indexOf('intro-start'))
  })

  it.each(LANGS)('AC-04 adds nothing when the goal is 0 (%s)', (lang) => {
    expect(intro(lang, 0)).toBe(intro(lang))
    expect(intro(lang, 0)).not.toContain('intro-goal')
  })
})

interface Options {
  accuracy?: number
  minAccuracy?: number
  missStreak?: number
  mode?: GameMode
  lessonIndex?: number
}

const renderModal = ({
  accuracy = 80,
  minAccuracy,
  missStreak,
  mode = 'lesson',
  lessonIndex = 1,
}: Options) => {
  const result: GameResult = {
    wpm: 20,
    cps: 2,
    accuracy,
    score: 4321,
    stars: 2,
    timeSeconds: 30,
    wordCount: 3,
    maxCombo: 5,
    mistakeMap: { a: 2 },
  }
  return renderToStaticMarkup(
    <CelebrationModal
      gameState={{ ...createInitialState(mode, 'easy', 3), lessonIndex }}
      result={result}
      onPlayAgain={noop}
      onTryLevel={noop}
      onPracticeWeak={noop}
      minAccuracy={minAccuracy}
      missStreak={missStreak}
      onChooseLesson={noop}
    />,
  )
}

describe('CelebrationModal goal', () => {
  it.each(LANGS)('AC-05 a miss shows both levels and the retry button (%s)', (lang) => {
    settings.lang = lang
    const html = renderModal({ minAccuracy: 90, missStreak: 1 })
    const text = tReplace(lang, 'goalMissed', 80, 90)
    expect(text).toMatch(/80%.*90%/)
    expect(html).toContain(text)
    expect(html).toContain(t(lang, 'btnRetryLesson'))
    expect(html).not.toContain(t(lang, 'celExcellent'))
    expect(html).toContain('celebration-stars')
    expect(html).toContain((4321).toLocaleString())
  })

  it.each<[string, Options]>([
    ['the goal is met', { accuracy: 90, minAccuracy: 90 }],
    ['the goal is off', { accuracy: 80, minAccuracy: 0 }],
    ['the mode is classic', { accuracy: 80, minAccuracy: 90, mode: 'classic' }],
  ])('AC-05 the result is unchanged when %s', (_name, options) => {
    const html = renderModal({ ...options, missStreak: 3 })
    expect(html).toBe(renderModal({ accuracy: options.accuracy, mode: options.mode }))
    expect(html).toContain(t('vi', 'btnPlayAgain'))
    expect(html).not.toContain('celebration-goal')
  })

  it.each(LANGS)('AC-07 suggests the easier lesson on the third miss (%s)', (lang) => {
    settings.lang = lang
    const button = tReplace(lang, 'btnEasierLesson', lessonLabel(LESSONS[0], lang))
    const second = renderModal({ minAccuracy: 90, missStreak: 2 })
    expect(second).not.toContain(button)
    expect(second).not.toContain(t(lang, 'goalEasierHint'))
    const third = renderModal({ minAccuracy: 90, missStreak: 3 })
    expect(third).toContain(button)
    expect(third).toContain(t(lang, 'goalEasierHint'))
    expect(third).toContain(t(lang, 'btnRetryLesson'))
  })

  it('AC-07 the first lesson gets encouragement instead of the button', () => {
    const html = renderModal({ minAccuracy: 90, missStreak: 3, lessonIndex: 0 })
    expect(html).toContain(t('vi', 'goalFirstLessonCheer'))
    expect(html).not.toContain(t('vi', 'goalEasierHint'))
    expect(html).not.toContain('btn-easier-lesson')
  })
})
