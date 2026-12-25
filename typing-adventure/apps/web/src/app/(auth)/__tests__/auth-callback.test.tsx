import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const nav = vi.hoisted(() => ({ query: '' }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  useSearchParams: () => new URLSearchParams(nav.query),
}))
vi.mock('next-auth/react', () => ({ signIn: vi.fn() }))
vi.mock('@/stores/settings-store', () => ({
  useSettingsStore: (select: (s: { lang: string }) => unknown) => select({ lang: 'vi' }),
}))

import LoginPage from '../login/page'
import RegisterPage from '../register/page'

const PAGES = [
  ['login', LoginPage, '/register'],
  ['register', RegisterPage, '/login'],
] as const

beforeEach(() => {
  nav.query = ''
})

describe.each(PAGES)('%s page', (_name, Page, other) => {
  it('AC-04 keeps the invite link when switching to the other page', () => {
    nav.query = `callbackUrl=${encodeURIComponent('http://localhost:3000/join/abc')}`
    expect(renderToStaticMarkup(<Page />)).toContain(
      `href="${other}?callbackUrl=${encodeURIComponent('/join/abc')}"`,
    )
  })

  it('AC-04 has a plain link without callbackUrl', () => {
    expect(renderToStaticMarkup(<Page />)).toContain(`href="${other}"`)
  })

  it('AC-05 drops a foreign host', () => {
    nav.query = `callbackUrl=${encodeURIComponent('//evil.com')}`
    const html = renderToStaticMarkup(<Page />)
    expect(html).toContain(`href="${other}"`)
    expect(html).not.toContain('evil.com')
  })
})
