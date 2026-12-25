import { describe, expect, it, vi } from 'vitest'
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { LESSONS } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'
import { lessonLabel } from '@/lib/lesson-label'
import { levelLabel } from '@/lib/level-label'
import type { StudentAssignment } from '@/lib/api/assignments'
import { AssignmentField } from '../AssignmentField'

const NOW = new Date('2026-12-25T05:00:00.000Z')

const assignment = (over: Partial<StudentAssignment> = {}): StudentAssignment => ({
  id: 'a1',
  title: 'Top row homework',
  gameMode: 'classic',
  level: 'hard',
  lessonIndex: null,
  deadline: null,
  createdAt: '2026-12-20T00:00:00.000Z',
  classroomName: '3A',
  ...over,
})

type FieldProps = Parameters<typeof AssignmentField>[0]

const props = (over: Partial<FieldProps> = {}): FieldProps => ({
  assignments: [assignment()],
  loadFailed: false,
  ageGroup: 'big',
  lockGamesUntilGoal: false,
  goalMet: false,
  lang: 'vi',
  now: NOW,
  onStart: () => {},
  ...over,
})

const render = (over: Partial<FieldProps> = {}) =>
  renderToStaticMarkup(<AssignmentField {...props(over)} />)

type Props = { children?: ReactNode; onClick?: () => void }

const elements = (node: ReactNode): ReactElement<Props>[] =>
  Children.toArray(node).flatMap((child) =>
    isValidElement<Props>(child) ? [child, ...elements(child.props.children)] : [],
  )

const button = (html: string) => html.match(/<button[^>]*>/)![0]

describe('AssignmentField', () => {
  it('AC-05 is hidden without assignments', () => {
    expect(render({ assignments: [] })).toBe('')
  })

  it.each(['vi', 'en'] as const)('AC-05 AC-07 shows title, level and deadline (%s)', (lang) => {
    const html = render({
      lang,
      assignments: [assignment({ deadline: '2026-12-26T00:00:00.000Z' })],
    })
    expect(html).toContain(t(lang, 'assignHeading'))
    expect(html).toContain('Top row homework')
    expect(html).toContain('3A')
    expect(html).toContain(levelLabel(lang, 'hard'))
    expect(html).toContain(lang === 'vi' ? 'Hạn: 26/12/2026' : 'Due: Dec 26, 2026')
    expect(html).not.toContain(t(lang, 'assignOverdue'))
  })

  it.each(['vi', 'en'] as const)('AC-05 AC-07 marks only late assignments (%s)', (lang) => {
    const late = t(lang, 'assignOverdue')
    const at = (deadline: string | null) =>
      render({ lang, assignments: [assignment({ deadline })] })
    expect(at('2026-12-24T00:00:00.000Z')).toContain(late)
    expect(at('2026-12-25T00:00:00.000Z')).not.toContain(late)
    expect(at(null)).not.toContain(late)
    expect(at(null)).toContain(t(lang, 'assignNoDeadline'))
  })

  it.each(['vi', 'en'] as const)('AC-05 names the assigned lesson (%s)', (lang) => {
    const html = render({ lang, assignments: [assignment({ gameMode: 'lesson', lessonIndex: 6 })] })
    expect(html).toContain(lessonLabel(LESSONS[6], lang))
  })

  it('AC-05 says so when the list cannot be loaded', () => {
    const html = render({ assignments: [], loadFailed: true })
    expect(html).toContain('role="status"')
    expect(html).toContain(t('vi', 'assignLoadFailed'))
  })

  it.each(['timeAttack', 'challenge'] as const)('AC-06 locks %s for kids', (gameMode) => {
    const html = render({ ageGroup: 'kid', assignments: [assignment({ gameMode })] })
    expect(button(html)).toContain('disabled=""')
    expect(html).toContain(t('vi', 'assignLockedAge'))
    const reason = button(html).match(/aria-describedby="([^"]+)"/)?.[1]
    expect(html).toContain(`id="${reason}"`)
  })

  it('AC-06 locks games until the daily goal is met', () => {
    const assignments = [assignment({ gameMode: 'challenge' })]
    const locked = render({ assignments, lockGamesUntilGoal: true })
    expect(button(locked)).toContain('disabled=""')
    expect(locked).toContain(t('vi', 'assignLockedGoal'))

    const open = render({ assignments, lockGamesUntilGoal: true, goalMet: true })
    expect(button(open)).not.toContain('disabled')
    expect(open).not.toContain(t('vi', 'assignLockedGoal'))
  })

  it.each(['classic', 'lesson'] as const)('AC-06 keeps %s open for kids', (gameMode) => {
    const html = render({
      ageGroup: 'kid',
      lockGamesUntilGoal: true,
      assignments: [assignment({ gameMode, lessonIndex: 0 })],
    })
    expect(button(html)).not.toContain('disabled')
  })

  it('AC-06 starts the assignment that was pressed', () => {
    const onStart = vi.fn()
    const assignments = [assignment(), assignment({ id: 'a2', gameMode: 'lesson', lessonIndex: 1 })]
    const buttons = elements(AssignmentField(props({ assignments, onStart }))).filter(
      (el) => el.type === 'button',
    )
    buttons[1].props.onClick!()
    expect(onStart.mock.calls).toEqual([[assignments[1]]])
  })
})
