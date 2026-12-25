import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SERVER_ONLY_SETTING_KEYS, userSettingsSchema } from '@/lib/settings-schema'

const updateSettings = vi.fn(async (data: Record<string, unknown>) => ({ success: true, data }))

vi.mock('@/lib/api/users', () => ({
  updateSettings: (data: Record<string, unknown>) => updateSettings(data),
  updateProfile: async () => ({ success: true }),
}))

const SESSION_SETTER = 'setIsLoggedIn'

const stateKeyOf = (setter: string) => setter.charAt(3).toLowerCase() + setter.slice(4)

async function collectPushedSettings() {
  const { useSettingsStore } = await import('../settings-store')
  const state = useSettingsStore.getState() as unknown as Record<string, unknown>
  const setters = Object.keys(state).filter(
    (key) => /^set[A-Z]/.test(key) && typeof state[key] === 'function' && key !== SESSION_SETTER,
  )
  useSettingsStore.getState().setIsLoggedIn(true)
  for (const setter of setters) {
    const key = stateKeyOf(setter)
    expect(state, `${setter} needs a state field named ${key}`).toHaveProperty(key)
    const run = state[setter] as (value: unknown) => void
    run(state[key])
  }
  vi.advanceTimersByTime(1000)
  return Object.assign({}, ...updateSettings.mock.calls.map(([patch]) => patch)) as Record<
    string,
    unknown
  >
}

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  updateSettings.mockClear()
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
    clear: () => {},
    key: () => null,
    length: 0,
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('settings store and API schema contract', () => {
  it('SS-06 the store pushes exactly the schema keys that are not server-only', async () => {
    const pushed = Object.keys(await collectPushedSettings())
    const serverOnly: readonly string[] = SERVER_ONLY_SETTING_KEYS
    const declared = Object.keys(userSettingsSchema.shape).filter((k) => !serverOnly.includes(k))
    expect(pushed.sort()).toEqual(declared.sort())
  })

  it('SS-06 everything the store pushes survives the schema unchanged', async () => {
    const pushed = await collectPushedSettings()
    expect(userSettingsSchema.parse(pushed)).toStrictEqual(pushed)
  })
})
