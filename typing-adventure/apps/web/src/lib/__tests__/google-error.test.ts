import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { en as enDict, vi as viDict } from '@typing-adventure/i18n'

const state = vi.hoisted(() => ({ query: '', lang: 'vi' }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(state.query),
}))
vi.mock('next-auth/react', () => ({ signIn: vi.fn() }))
vi.mock('@/components/ui/TopBar', () => ({ TopBar: () => null }))
vi.mock('@/stores/settings-store', () => ({
  useSettingsStore: (select: (s: { lang: string }) => unknown) => select({ lang: state.lang }),
}))

import LoginPage from '@/app/(auth)/login/page'
import { googleErrorKey } from '../google-error'

const CODES = [
  ['GoogleEmailTaken', 'authGoogleEmailTaken'],
  ['GoogleEmailUnverified', 'authGoogleEmailUnverified'],
  ['OAuthCallbackError', 'authGoogleFailed'],
] as const

const UNKNOWN = ['LaLa<b>x</b>', 'constructor', '__proto__', 'toString', '', null, undefined]

function renderLogin(query: string, lang: 'vi' | 'en') {
  state.query = query
  state.lang = lang
  return renderToString(createElement(LoginPage))
}

beforeEach(() => {
  state.query = ''
  state.lang = 'vi'
})

describe('Google sign-in errors', () => {
  it.each(CODES)('AC-06: %s maps to a message in both languages', (code, key) => {
    expect(googleErrorKey(code)).toBe(key)
    expect(viDict[key]).toBeTruthy()
    expect(enDict[key]).toBeTruthy()
    expect(enDict[key]).not.toBe(viDict[key])
  })

  it.each(UNKNOWN)('AC-06: unknown code %s has no message', (code) => {
    expect(googleErrorKey(code)).toBeNull()
  })

  it.each(CODES)('AC-06: /login shows the message for %s in the chosen language', (code, key) => {
    expect(renderLogin(`error=${code}`, 'vi')).toContain(viDict[key])
    expect(renderLogin(`error=${code}`, 'en')).toContain(enDict[key])
  })

  it('AC-06: /login prints nothing for an unknown code', () => {
    const html = renderLogin('error=StrangeCode123', 'vi')
    expect(html).toContain('auth-card')
    expect(html).not.toContain('auth-error')
    expect(html).not.toContain('StrangeCode123')
  })
})
