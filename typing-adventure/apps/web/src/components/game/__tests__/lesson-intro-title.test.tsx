import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { LESSONS, getLessonGroups, getLessonIntro } from '@typing-adventure/game-engine'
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
  return [...group![1].matchAll(/<span class="choice-label"[^>]*>([\s\S]*?)<\/span>/g)].map((m) =>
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
    const shownOrder = getLessonGroups().flatMap((g) => g.lessons.map((l) => l.index))
    expect(shownOrder.map((i) => introTitle(lang, i))).toEqual(labels)
  })

  it.each(LANGS)('AC-03 an out-of-range index falls back to the first lesson (%s)', (lang) => {
    expect(introTitle(lang, LESSONS.length)).toBe(lessonLabel(LESSONS[0], lang))
  })
})

describe('GameEngine source', () => {
  const source = readFileSync(new URL('../GameEngine.tsx', import.meta.url), 'utf8')

  it('AC-04 does not treat the last lesson as the "all" lesson', () => {
    expect(source.includes('LESSONS.length - 1')).toBe(false)
  })

  it('AC-04 renders LessonIntro without a title prop', () => {
    const tag = source.match(/<LessonIntro\b[\s\S]*?\/>/)
    expect(tag).toBeTruthy()
    expect(tag![0]).toContain('lessonIndex=')
    expect(tag![0]).not.toMatch(/\btitle=/)
  })

  it.each(['LESSONS', 'plainLabel'])('AC-04 no longer imports or uses %s', (name) => {
    expect(source.match(new RegExp(`\\b${name}\\b`, 'g')) ?? []).toEqual([])
  })
})

describe('LessonIntro body', () => {
  const render = (lang: Lang, lessonIndex: number) =>
    renderToStaticMarkup(<LessonIntro lang={lang} lessonIndex={lessonIndex} onStart={noop} />)

  const shownKeys = (html: string) =>
    [...html.matchAll(/<kbd[^>]*data-key="([^"]*)"[^>]*class="intro-key[^"]*"/g)].map((m) =>
      text(m[1]),
    )

  const startLabel = (html: string) => {
    const button = html.match(
      /<button[^>]*class="[^"]*\bintro-start\b[^"]*"[^>]*>([\s\S]*?)<\/button>/,
    )
    expect(button).toBeTruthy()
    return text(button![1])
  }

  it.each(LANGS)('AC-05 a new-key lesson keeps its keys, hand and start button (%s)', (lang) => {
    const html = render(lang, 0)
    expect(shownKeys(html)).toEqual(getLessonIntro(0).newKeys)
    expect(html).toMatch(/class="[^"]*\bfinger--active\b/)
    expect(text(html)).toContain(t(lang, 'introNewKeys'))
    expect(html).not.toContain('class="intro-review"')
    expect(startLabel(html)).toBe(t(lang, 'introStart'))
  })

  it.each(LANGS)('AC-05 a review lesson keeps its review line and start button (%s)', (lang) => {
    const reviewIndex = LESSONS.findIndex((_, i) => getLessonIntro(i).newKeys.length === 0)
    expect(reviewIndex).toBeGreaterThanOrEqual(0)
    const html = render(lang, reviewIndex)
    expect(shownKeys(html)).toEqual([])
    expect(text(html)).toContain(t(lang, 'introReview'))
    expect(startLabel(html)).toBe(t(lang, 'introStart'))
  })
})
