import { describe, expect, it, vi } from 'vitest'
import { createUserLoad, invalidateUserLoads } from '../user-load'

function deferred() {
  let resolve!: (ok: boolean) => void
  const promise = new Promise<boolean>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

type Load = (userId: string, isCurrent: () => boolean) => Promise<boolean>

describe('createUserLoad', () => {
  it('AC-04 loads once for the same user', async () => {
    const load = vi.fn<Load>(async () => true)
    const userLoad = createUserLoad(load)
    expect(userLoad.isLoaded('u1')).toBe(false)

    await userLoad.run('u1')
    await userLoad.run('u1')

    expect(load).toHaveBeenCalledTimes(1)
    expect(userLoad.isLoaded('u1')).toBe(true)
    expect(userLoad.isLoaded('u2')).toBe(false)
  })

  it('AC-04 shares one load between concurrent runs', async () => {
    const reply = deferred()
    const load = vi.fn<Load>(() => reply.promise)
    const userLoad = createUserLoad(load)

    const runs = [userLoad.run('u1'), userLoad.run('u1')]
    expect(userLoad.isLoaded('u1')).toBe(false)
    reply.resolve(true)
    await Promise.all(runs)

    expect(load).toHaveBeenCalledTimes(1)
    expect(userLoad.isLoaded('u1')).toBe(true)
  })

  it.each<[string, Load]>([
    ['returns false', async () => false],
    ['rejects', async () => Promise.reject(new Error('boom'))],
    [
      'throws',
      () => {
        throw new Error('boom')
      },
    ],
  ])('AC-04 retries on the next run when the load %s', async (_name, failing) => {
    const load = vi.fn<Load>(async () => true).mockImplementationOnce(failing)
    const userLoad = createUserLoad(load)

    await expect(userLoad.run('u1')).resolves.toBeUndefined()
    expect(userLoad.isLoaded('u1')).toBe(false)
    await userLoad.run('u1')

    expect(load).toHaveBeenCalledTimes(2)
    expect(userLoad.isLoaded('u1')).toBe(true)
  })

  it.each([true, false])(
    'AC-03 an old load ending late with %s leaves the new user alone',
    async (ok) => {
      const old = deferred()
      const current: Record<string, () => boolean> = {}
      const load = vi.fn<Load>((userId, isCurrent) => {
        current[userId] = isCurrent
        return userId === 'u1' ? old.promise : Promise.resolve(true)
      })
      const userLoad = createUserLoad(load)

      const oldRun = userLoad.run('u1')
      expect(current.u1()).toBe(true)
      await userLoad.run('u2')
      expect(current.u1()).toBe(false)
      expect(current.u2()).toBe(true)
      old.resolve(ok)
      await oldRun

      expect(userLoad.isLoaded('u1')).toBe(false)
      expect(userLoad.isLoaded('u2')).toBe(true)
    },
  )

  it('AC-03 an invalidated load does not count for the next run of the same user', async () => {
    const old = deferred()
    const currents: (() => boolean)[] = []
    const load = vi.fn<Load>((_userId, isCurrent) => {
      currents.push(isCurrent)
      return currents.length === 1 ? old.promise : Promise.resolve(false)
    })
    const userLoad = createUserLoad(load)

    const oldRun = userLoad.run('u1')
    userLoad.invalidate()
    expect(currents[0]()).toBe(false)
    const newRun = userLoad.run('u1')
    old.resolve(true)
    await Promise.all([oldRun, newRun])

    expect(load).toHaveBeenCalledTimes(2)
    expect(userLoad.isLoaded('u1')).toBe(false)
  })

  it('AC-03 invalidateUserLoads resets every load', async () => {
    const loads = [createUserLoad(async () => true), createUserLoad(async () => true)]
    await Promise.all(loads.map((l) => l.run('u1')))

    invalidateUserLoads()

    expect(loads.map((l) => l.isLoaded('u1'))).toEqual([false, false])
  })
})
