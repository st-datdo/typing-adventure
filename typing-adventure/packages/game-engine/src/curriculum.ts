import type { LessonDef } from './types'
import { LESSONS } from './words'

export type LessonGroupId = 'grade3' | 'grade4' | 'extra'

export interface LessonGroup {
  id: LessonGroupId
  lessons: { index: number; lesson: LessonDef }[]
}

const GROUP_LESSON_IDS: [LessonGroupId, string[]][] = [
  ['grade3', ['home', 'top', 'bottom', 'home-top', 'all']],
  ['grade4', ['numbers-mid', 'numbers-edge', 'passage']],
  [
    'extra',
    [
      'symbols-basic',
      'symbols-shift',
      'numbers-real',
      'numpad-digits',
      'numpad-math',
      'telex-letters',
      'telex-tones',
      'telex-words',
    ],
  ],
]

export function getLessonGroups(): LessonGroup[] {
  return GROUP_LESSON_IDS.map(([id, lessonIds]) => ({
    id,
    lessons: lessonIds.map((lessonId) => {
      const index = LESSONS.findIndex((lesson) => lesson.id === lessonId)
      return { index, lesson: LESSONS[index] }
    }),
  }))
}
