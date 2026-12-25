import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { useSettingsStore } from '@/stores/settings-store'
import { AccessibilityFields, AccessibilityFieldsView } from '../AccessibilityFields'

type Props = Record<string, unknown> & { children?: ReactNode }
type Component = (props: Props) => ReactNode

function hosts(node: ReactNode): ReactElement<Props>[] {
  if (Array.isArray(node)) return node.flatMap(hosts)
  if (!isValidElement<Props>(node)) return []
  if (typeof node.type === 'function') return hosts((node.type as Component)(node.props))
  return [node, ...hosts(node.props.children)]
}

function mount() {
  let found: ReactElement<Props>[] = []
  function Probe() {
    found = hosts(<AccessibilityFields />)
    return null
  }
  renderToStaticMarkup(<Probe />)
  return found
}

function checkbox(found: ReactElement<Props>[], name: string) {
  const label = found.find((e) => e.props.children === name)
  expect(label, name).toBeTruthy()
  return found.find(
    (e) => e.props.type === 'checkbox' && e.props['aria-labelledby'] === label!.props.id,
  )!
}

const values = () =>
  Object.fromEntries(
    Object.entries(useSettingsStore.getState()).filter(([, v]) => typeof v !== 'function'),
  )

beforeEach(() => {
  useSettingsStore.setState(useSettingsStore.getInitialState(), true)
})

describe('AccessibilityFields high contrast', () => {
  it('AC-01 the switch sits in the Accessibility group and starts off', () => {
    const found = mount()
    const group = found.find((e) => e.props.role === 'group')!
    const input = checkbox(hosts(group), 'Tương phản cao')
    expect(input.props.checked).toBe(false)
    expect(found.some((e) => e.props.id === input.props['aria-describedby'])).toBe(true)
  })

  it.each([
    ['vi', 'Tương phản cao', 'Phông chữ dễ đọc'],
    ['en', 'High contrast', 'Easy-to-read font'],
  ] as const)('AC-01 %s shows a named switch that follows its own prop', (lang, name, font) => {
    const view = (highContrast: boolean) =>
      hosts(
        <AccessibilityFieldsView
          lang={lang}
          readableFont={false}
          onReadableFontChange={() => {}}
          highContrast={highContrast}
          onHighContrastChange={() => {}}
        />,
      )
    expect(checkbox(view(false), name).props.checked).toBe(false)
    expect(checkbox(view(true), name).props.checked).toBe(true)
    expect(checkbox(view(true), font).props.checked).toBe(false)
  })

  it('AC-01 switching on and off changes only highContrast', () => {
    useSettingsStore.setState({ theme: 'colorful', readableFont: true })
    const before = values()
    const change = checkbox(mount(), 'Tương phản cao').props.onChange as (e: unknown) => void
    change({ target: { checked: true } })
    expect(values()).toEqual({ ...before, highContrast: true })
    change({ target: { checked: false } })
    expect(values()).toEqual({ ...before, highContrast: false })
  })
})
