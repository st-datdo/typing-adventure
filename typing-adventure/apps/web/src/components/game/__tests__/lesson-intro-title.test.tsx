import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { LESSONS } from '@typing-adventure/game-engine'
import type { Lang } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'
import { plainLabel } from '@/lib/kr/plain-label'
import { lessonLabel } from '@/lib/lesson-label'
import { SideNav } from '@/components/layout/SideNav'
import { LessonIntro } from '../LessonIntro'

const settings = vi.hoisted(() => ({
  lang: 'vi' as 'vi' | 'en',
  level: 'easy',
  soundMode: 'default',
  ageGroup: null,
  lockGamesUntilGoal: false,
  setLang: () => {},
  setSoundMode: () => {},
}))

vi.mock('@/stores/settings-store', () => ({
  useSettingsStore: <T,>(selector?: (s: typeof settings) => T) =>
    selector ? selector(settings) : settings,
}))

const LANGS: Lang[] = ['vi', 'en']
const noop = () => {}

const text = (html: string) =>
  html
    .replace(/<[^>]*>/g, '')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim()

const introTitle = (lang: Lang, lessonIndex: number) => {
  const html = renderToStaticMarkup(
    <LessonIntro lang={lang} lessonIndex={lessonIndex} onStart={noop} />,
  )
  const heading = html.match(/<h2[^>]*id="lesson-intro-title"[^>]*>([\s\S]*?)<\/h2>/)
  expect(heading).toBeTruthy()
  return text(heading![1])
}

const sideNavLessonLabels = (lang: Lang) => {
  settings.lang = lang
  const html = renderToStaticMarkup(
    <SideNav
      open
      onClose={noop}
      gameMode="lesson"
      lessonIndex={0}
      timeAttackDuration={60}
      selectedWordPackId={null}
      onModeChange={noop}
      onLevelChange={noop}
      onLessonChange={noop}
      onTimeAttackChange={noop}
      onWordPackChange={noop}
      onOpenSettings={noop}
      onOpenHistory={noop}
    />,
  )
  const group = html.match(
    /<div[^>]*role="radiogroup"[^>]*aria-labelledby="nav-lesson-label"[^>]*>([\s\S]*?)<\/div>/,
  )
  expect(group).toBeTruthy()
  return [...group![1].matchAll(/<span class="choice-label">([\s\S]*?)<\/span>/g)].map((m) =>
    text(m[1]),
  )
}

const indexOfLesson = (id: string) => {
  const index = LESSONS.findIndex((l) => l.id === id)
  expect(index).toBeGreaterThanOrEqual(0)
  return index
}

beforeEach(() => {
  settings.lang = 'vi'
})

describe('LessonIntro title', () => {
  it.each(LANGS)('AC-01 numpad-math shows its own name, not the "all" name (%s)', (lang) => {
    const title = introTitle(lang, indexOfLesson('numpad-math'))
    expect(title).toBe(plainLabel(t(lang, 'lessonNumpadMath')))
    expect(title).not.toBe(plainLabel(t(lang, 'lessonAll')))
  })

  it.each(LANGS)('AC-02 all shows the "all" name (%s)', (lang) => {
    expect(introTitle(lang, indexOfLesson('all'))).toBe(plainLabel(t(lang, 'lessonAll')))
  })

  it.each(LANGS)('AC-03 every lesson title matches the SideNav label (%s)', (lang) => {
    const labels = sideNavLessonLabels(lang)
    expect(labels).toHaveLength(LESSONS.length)
    expect(LESSONS.map((_, i) => introTitle(lang, i))).toEqual(labels)
  })

  it.each(LANGS)('AC-03 an out-of-range index falls back to the first lesson (%s)', (lang) => {
    expect(introTitle(lang, LESSONS.length)).toBe(lessonLabel(LESSONS[0], lang))
  })
})
