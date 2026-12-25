import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SideNav } from '../SideNav'

const settings = vi.hoisted(() => ({
  lang: 'vi',
  level: 'easy',
  soundMode: 'default',
  ageGroup: 'kid',
  lockGamesUntilGoal: false,
}))
const game = vi.hoisted(() => ({ source: { kind: 'normal' } as { kind: string } }))
const rendered = vi.hoisted(() => ({ modeCards: null as unknown }))

vi.mock('@/stores/settings-store', () => ({
  useSettingsStore: <T,>(selector?: (s: typeof settings) => T) =>
    selector ? selector(settings) : settings,
}))

vi.mock('@/stores/game-store', () => ({
  useGameStore: <T,>(selector?: (s: typeof game) => T) => (selector ? selector(game) : game),
}))

vi.mock('@/components/ui/ChoiceCards', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/ui/ChoiceCards')>()
  return {
    ChoiceCards: (props: Parameters<typeof actual.ChoiceCards>[0]) => {
      const tree = actual.ChoiceCards(props)
      if (props.labelId === 'nav-mode-label') rendered.modeCards = tree
      return tree
    },
  }
})

type Props = { children?: ReactNode; role?: string; onClick?: () => void }

const elements = (node: ReactNode): ReactElement<Props>[] =>
  Children.toArray(node).flatMap((child) =>
    isValidElement<Props>(child) ? [child, ...elements(child.props.children)] : [],
  )

const noop = () => {}
const onModeChange = vi.fn()

const clickMode = (label: string) => {
  renderToStaticMarkup(
    <SideNav
      open
      onClose={noop}
      gameMode="classic"
      lessonIndex={0}
      timeAttackDuration={60}
      selectedWordPackId={null}
      onModeChange={onModeChange}
      onLevelChange={noop}
      onLessonChange={noop}
      onTimeAttackChange={noop}
      onWordPackChange={noop}
      onOpenSettings={noop}
      onOpenHistory={noop}
    />,
  )
  const card = elements(rendered.modeCards as ReactNode).find(
    (el) => el.props.role === 'radio' && renderToStaticMarkup(el).includes(`>${label}<`),
  )
  expect(card, label).toBeDefined()
  card!.props.onClick!()
}

beforeEach(() => {
  onModeChange.mockClear()
  rendered.modeCards = null
})

describe('SideNav leaving a practice text', () => {
  it.each(['custom', 'weak'])('AC-07 the Classic card leaves a %s game', (kind) => {
    game.source = { kind }
    clickMode('Cổ điển')
    expect(onModeChange).toHaveBeenCalledTimes(1)
    expect(onModeChange).toHaveBeenCalledWith('classic')
  })

  it('AC-07 the Classic card keeps a normal game', () => {
    game.source = { kind: 'normal' }
    clickMode('Cổ điển')
    expect(onModeChange).not.toHaveBeenCalled()
  })

  it('AC-07 another mode card still changes the mode', () => {
    game.source = { kind: 'normal' }
    clickMode('Bài học')
    expect(onModeChange).toHaveBeenCalledWith('lesson')
  })
})
