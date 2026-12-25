import { describe, expect, it, vi } from 'vitest'
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { getLessonGroups } from '@typing-adventure/game-engine'
import type { Lang } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'
import { lessonLabel } from '@/lib/lesson-label'
import {
  AssignmentFields,
  AssignmentForm,
  EMPTY_ASSIGNMENT,
  toAssignmentInput,
  type AssignmentFormValues,
} from '../AssignmentForm'

type Props = {
  children?: ReactNode
  id?: string
  value?: string | number
  onChange?: (e: { target: { value: string } }) => void
}

const elements = (node: ReactNode): ReactElement<Props>[] =>
  Children.toArray(node).flatMap((child) =>
    isValidElement<Props>(child) ? [child, ...elements(child.props.children)] : [],
  )

const fields = (
  values: Partial<AssignmentFormValues> = {},
  onChange: (values: AssignmentFormValues) => void = () => {},
  lang: Lang = 'vi',
) =>
  elements(
    AssignmentFields({ idPrefix: 'f', values: { ...EMPTY_ASSIGNMENT, ...values }, onChange, lang }),
  )

const byId = (all: ReactElement<Props>[], id: string) => all.find((el) => el.props.id === id)

const optionsOf = (select: ReactElement<Props>) =>
  elements(select.props.children)
    .filter((el) => el.type === 'option')
    .map((el) => [el.props.value, el.props.children])

describe('AssignmentForm', () => {
  it('AC-04 offers exactly the four playable modes', () => {
    const mode = byId(fields(), 'f-mode')!
    expect(optionsOf(mode).map(([value]) => value)).toEqual([
      'classic',
      'lesson',
      'timeAttack',
      'challenge',
    ])
  })

  it.each(['classic', 'timeAttack', 'challenge'] as const)(
    'AC-04 has no lesson list in %s',
    (gameMode) => {
      expect(byId(fields({ gameMode }), 'f-lesson')).toBeUndefined()
    },
  )

  it.each(['vi', 'en'] as const)('AC-04 lists every lesson by its original index (%s)', (lang) => {
    const lesson = byId(
      fields({ gameMode: 'lesson' }, () => {}, lang),
      'f-lesson',
    )!
    expect(optionsOf(lesson)).toEqual(
      getLessonGroups().flatMap((group) =>
        group.lessons.map(({ index, lesson: def }) => [index, lessonLabel(def, lang)]),
      ),
    )
  })

  it('AC-04 sends the picked lesson', () => {
    const onChange = vi.fn()
    const values = { ...EMPTY_ASSIGNMENT, title: 'Homework', gameMode: 'lesson' as const }
    byId(fields(values, onChange), 'f-lesson')!.props.onChange!({ target: { value: '7' } })
    expect(onChange).toHaveBeenCalledWith({ ...values, lessonIndex: 7 })
    expect(toAssignmentInput(onChange.mock.calls[0][0])).toEqual({
      title: 'Homework',
      gameMode: 'lesson',
      level: 'easy',
      lessonIndex: 7,
    })
  })

  it('AC-04 sends no lesson for another mode and keeps the deadline', () => {
    expect(
      toAssignmentInput({
        title: 'Homework',
        gameMode: 'classic',
        level: 'hard',
        lessonIndex: 7,
        deadline: '2026-12-25',
      }),
    ).toEqual({ title: 'Homework', gameMode: 'classic', level: 'hard', deadline: '2026-12-25' })
  })

  it.each(['vi', 'en'] as const)('AC-07 follows the language and starts disabled (%s)', (lang) => {
    const html = renderToStaticMarkup(
      <AssignmentForm classroomId="c1" lang={lang} onCreated={() => {}} />,
    )
    expect(html).toContain(t(lang, 'assignFormName'))
    expect(html).toMatch(
      new RegExp(`<button[^>]*disabled=""[^>]*>${t(lang, 'assignFormSubmit')}</button>`),
    )
  })
})
