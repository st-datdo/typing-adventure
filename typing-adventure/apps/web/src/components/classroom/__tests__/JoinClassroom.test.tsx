import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { Lang } from '@typing-adventure/game-engine'
import { en, t, tReplace, vi as viText, type TranslationKey } from '@typing-adventure/i18n'
import { JoinClassroomCard, joinErrorOf, type JoinState } from '../JoinClassroom'

vi.mock('@/stores/settings-store', () => ({ useSettingsStore: () => 'vi' }))

const LANGS: Lang[] = ['vi', 'en']
const RAW =
  /invite_not_found|profile_not_allowed|Too many requests|Network error|undefined|null|\{\d\}/
const LOCKED = /<button[^>]* disabled=""/
const PARENT = { id: 'p', name: 'Lan', avatar: '👩', joined: false }
const KID = { id: 'k', name: 'An', avatar: '🦊', joined: true }
const NAMELESS = { id: 'n', name: null, avatar: '🐶', joined: false }

const ready = (over: Partial<Extract<JoinState, { status: 'ready' }>> = {}): JoinState => ({
  status: 'ready',
  classroomName: 'Lớp 3A',
  profiles: [PARENT, KID, NAMELESS],
  selectedId: null,
  busy: false,
  error: null,
  ...over,
})

const render = (lang: Lang, state: JoinState) =>
  renderToStaticMarkup(
    <JoinClassroomCard
      lang={lang}
      state={state}
      loginHref="/login?callbackUrl=%2Fjoin%2Fabc"
      onSelect={() => {}}
      onConfirm={() => {}}
      onRetry={() => {}}
      onJoinAnother={() => {}}
    />,
  )

const buttons = (html: string) => html.match(/<button[\s\S]*?<\/button>/g) ?? []
const confirmButton = (lang: Lang, html: string) =>
  buttons(html).find((b) => b.includes(t(lang, 'joinConfirm')))

describe.each(LANGS)('join card in %s', (lang) => {
  it('AC-01 one profile can confirm right away', () => {
    const html = render(lang, ready({ profiles: [PARENT], selectedId: 'p' }))
    expect(html).toContain('Lớp 3A')
    expect(html).toContain('Lan')
    expect(html).not.toContain('aria-pressed')
    expect(confirmButton(lang, html)).toBeDefined()
    expect(confirmButton(lang, html)).not.toMatch(LOCKED)
    expect(html).not.toMatch(RAW)
  })

  it('AC-01 several profiles start with nobody chosen and a locked button', () => {
    const html = render(lang, ready())
    expect(html).toContain(t(lang, 'joinChoose'))
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(3)
    expect(html).not.toContain('aria-pressed="true"')
    expect(confirmButton(lang, html)).toMatch(LOCKED)
    expect(buttons(html).find((b) => b.includes('🦊'))).toContain(t(lang, 'joinAlready'))
    expect(buttons(html).find((b) => b.includes('🐶'))).toContain(t(lang, 'joinNoName'))
    expect(html).not.toMatch(RAW)
  })

  it('AC-01 choosing a profile unlocks the button', () => {
    const html = render(lang, ready({ selectedId: 'n' }))
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1)
    expect(confirmButton(lang, html)).not.toMatch(LOCKED)
  })

  it('AC-02 every button is locked while sending', () => {
    const html = render(lang, ready({ selectedId: 'n', busy: true }))
    expect(buttons(html)).toHaveLength(4)
    expect(buttons(html).every((b) => LOCKED.test(b))).toBe(true)
    expect(html).toContain(t(lang, 'joinSending'))
  })

  it.each([
    [false, 'joinDone'],
    [true, 'joinDoneAlready'],
  ] as const)('AC-02 the result with alreadyMember %s', (alreadyMember, key) => {
    const html = render(lang, {
      status: 'joined',
      classroomName: 'Lớp 3A',
      profileName: 'An',
      alreadyMember,
      canJoinAnother: true,
    })
    expect(html).toContain(tReplace(lang, key, 'An', 'Lớp 3A'))
    expect(html).toContain(t(lang, 'joinAnother'))
    expect(html).not.toMatch(RAW)
  })

  it.each([
    ['invite_not_found', 'joinErrInvalid', false],
    ['Too many requests', 'joinErrRateLimited', true],
    ['Network error', 'joinErrNetwork', true],
    ['Failed to join classroom', 'joinErrGeneric', true],
    [undefined, 'joinErrGeneric', true],
  ] as const)('AC-07 the error %j has a friendly message', (error, key, canRetry) => {
    const html = render(lang, { status: 'error', error: joinErrorOf(error) })
    expect(html).toContain('role="alert"')
    expect(html).toContain(t(lang, key))
    expect(html.includes(t(lang, 'joinRetry'))).toBe(canRetry)
    expect(html).not.toMatch(RAW)
  })

  it('AC-04 an expired session gets a login link back to the invite', () => {
    const html = render(lang, { status: 'error', error: joinErrorOf('Unauthorized') })
    expect(html).toContain(t(lang, 'joinErrLogin'))
    expect(html).toContain('href="/login?callbackUrl=%2Fjoin%2Fabc"')
  })

  it('AC-07 a failed confirm keeps the choice and shows the message', () => {
    const html = render(lang, ready({ selectedId: 'n', error: 'network' }))
    expect(html).toContain(t(lang, 'joinErrNetwork'))
    expect(html).toContain('aria-pressed="true"')
    expect(confirmButton(lang, html)).not.toMatch(LOCKED)
  })
})

describe('join translations', () => {
  it('AC-07 every join key has its own text in both languages', () => {
    const keys = Object.keys(viText).filter((key) => /^join[A-Z]/.test(key)) as TranslationKey[]
    expect(keys.length).toBeGreaterThan(10)
    for (const key of keys) {
      expect(en[key]).toBeTruthy()
      expect(en[key]).not.toBe(viText[key])
    }
  })
})
