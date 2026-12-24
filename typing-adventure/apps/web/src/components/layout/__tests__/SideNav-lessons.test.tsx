import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { getLessonGroups } from '@typing-adventure/game-engine'
import type { Lang } from '@typing-adventure/game-engine'
import { lessonGoal, lessonLabel } from '@/lib/lesson-label'
import { SideNav } from '../SideNav'

const settings = vi.hoisted(() => ({
  lang: 'vi' as 'vi' | 'en',
  level: 'easy',
  soundMode: 'default',
  ageGroup: 'kid',
  lockGamesUntilGoal: false,
  setLang: () => {},
  setSoundMode: () => {},
}))

vi.mock('@/stores/settings-store', () => ({
  useSettingsStore: <T,>(selector?: (s: typeof settings) => T) =>
    selector ? selector(settings) : settings,
}))

const noop = () => {}

const decode = (s: string) =>
  s
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')

const lessonPicker = (lang: Lang, lessonIndex: number) => {
  settings.lang = lang
  const html = renderToStaticMarkup(
    <SideNav
      open
      onClose={noop}
      gameMode="lesson"
      lessonIndex={lessonIndex}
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
  const picker = html.match(
    /<div[^>]*role="radiogroup"[^>]*aria-labelledby="nav-lesson-label"[^>]*>([\s\S]*?)<\/div>/,
  )
  expect(picker).toBeTruthy()
  return picker![1]
}

const TITLES: Record<Lang, string[]> = {
  vi: ['Lớp 3', 'Lớp 4', 'Luyện thêm'],
  en: ['Grade 3', 'Grade 4', 'Extra practice'],
}

describe('SideNav lesson picker', () => {
  it.each(['vi', 'en'] as const)(
    'AC-04 lists titles, lessons and goals in curriculum order (%s)',
    (lang) => {
      const shown = [
        ...lessonPicker(lang, 0).matchAll(
          /class="(choice-group|choice-label|choice-hint)"[^>]*>([^<]*)</g,
        ),
      ].map((m) => [m[1], decode(m[2])])
      const expected = getLessonGroups().flatMap((group, i) => [
        ['choice-group', TITLES[lang][i]],
        ...group.lessons.flatMap(({ lesson }) => [
          ['choice-label', lessonLabel(lesson, lang)],
          ['choice-hint', lessonGoal(lesson, lang)],
        ]),
      ])
      expect(shown).toEqual(expected)
      expect(shown.filter(([kind]) => kind === 'choice-label')).toHaveLength(13)
    },
  )

  it('AC-05 checks the lesson by its original index, not its position on screen', () => {
    for (const { index, lesson } of getLessonGroups().flatMap((g) => g.lessons)) {
      const cards = lessonPicker('vi', index).match(/<button[\s\S]*?<\/button>/g) ?? []
      const checked = cards.filter((c) => c.includes('aria-checked="true"'))
      expect(checked, lesson.id).toHaveLength(1)
      expect(decode(checked[0]), lesson.id).toContain(`>${lessonLabel(lesson, 'vi')}<`)
    }
  })
})
