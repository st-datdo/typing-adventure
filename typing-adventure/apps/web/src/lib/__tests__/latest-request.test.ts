import { describe, expect, it, vi } from 'vitest'
import { startRequest } from '../latest-request'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

function replaceRequest() {
  const a = deferred<string>()
  const b = deferred<string>()
  const signals: AbortSignal[] = []
  const onResult = vi.fn<(result: string) => void>()
  const load = (promise: Promise<string>) => (signal: AbortSignal) => {
    signals.push(signal)
    return promise
  }
  const cancelA = startRequest(load(a.promise), onResult)
  cancelA()
  startRequest(load(b.promise), onResult)
  return { a, b, signals, onResult }
}

describe('startRequest', () => {
  it('delivers the result of a request that was not cancelled', async () => {
    const onResult = vi.fn()
    startRequest(async () => 'A', onResult)
    await flush()
    expect(onResult.mock.calls).toEqual([['A']])
  })

  it('AC-04: aborts only the signal of the cancelled request', () => {
    const { signals } = replaceRequest()
    expect(signals.map((s) => s.aborted)).toEqual([true, false])
  })

  it('AC-04: ignores the old result when it arrives after the new one', async () => {
    const { a, b, onResult } = replaceRequest()
    b.resolve('B')
    await flush()
    a.resolve('A')
    await flush()
    expect(onResult.mock.calls).toEqual([['B']])
  })

  it('AC-04: ignores the old result when it arrives before the new one', async () => {
    const { a, b, onResult } = replaceRequest()
    a.resolve('A')
    await flush()
    expect(onResult).not.toHaveBeenCalled()
    b.resolve('B')
    await flush()
    expect(onResult.mock.calls).toEqual([['B']])
  })
})
