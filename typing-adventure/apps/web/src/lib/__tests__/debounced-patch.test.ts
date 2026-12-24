import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDebouncedPatch } from '../debounced-patch'

interface Sample {
  a: number
  b: string
}

const send = vi.fn((_patch: Partial<Sample>) => {})

beforeEach(() => {
  vi.useFakeTimers()
  send.mockReset()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('createDebouncedPatch', () => {
  it('merges pushes and restarts the delay on each one', () => {
    const queue = createDebouncedPatch<Sample>(send, 300)
    queue.push({ a: 1 })
    vi.advanceTimersByTime(200)
    queue.push({ b: 'x' })
    vi.advanceTimersByTime(200)
    queue.push({ a: 2 })
    vi.advanceTimersByTime(299)
    expect(send).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(send.mock.calls).toEqual([[{ a: 2, b: 'x' }]])
  })

  it('starts from an empty patch after sending', () => {
    const queue = createDebouncedPatch<Sample>(send, 300)
    queue.push({ a: 1 })
    vi.advanceTimersByTime(300)
    queue.push({ b: 'x' })
    vi.advanceTimersByTime(300)
    expect(send.mock.calls).toEqual([[{ a: 1 }], [{ b: 'x' }]])
  })

  it('keeps a push made while sending for the next request', () => {
    const queue = createDebouncedPatch<Sample>(send, 300)
    send.mockImplementationOnce(() => queue.push({ b: 'x' }))
    queue.push({ a: 1 })
    vi.advanceTimersByTime(600)
    expect(send.mock.calls).toEqual([[{ a: 1 }], [{ b: 'x' }]])
  })

  it('does not resend a patch whose send threw', () => {
    const queue = createDebouncedPatch<Sample>(send, 300)
    send.mockImplementationOnce(() => {
      throw new Error('boom')
    })
    queue.push({ a: 1 })
    expect(() => vi.advanceTimersByTime(300)).toThrow('boom')
    queue.push({ b: 'x' })
    vi.advanceTimersByTime(300)
    expect(send).toHaveBeenLastCalledWith({ b: 'x' })
  })

  it('drop removes one field and keeps the rest', () => {
    const queue = createDebouncedPatch<Sample>(send, 300)
    queue.push({ a: 1, b: 'x' })
    queue.drop('a')
    vi.advanceTimersByTime(300)
    expect(send.mock.calls).toEqual([[{ b: 'x' }]])
  })

  it('drop cancels the timer when nothing is left', () => {
    const queue = createDebouncedPatch<Sample>(send, 300)
    queue.push({ a: 1 })
    queue.drop('a')
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(300)
    expect(send).not.toHaveBeenCalled()
  })

  it('never sends an empty patch', () => {
    const queue = createDebouncedPatch<Sample>(send, 300)
    queue.push({})
    vi.advanceTimersByTime(300)
    expect(send).not.toHaveBeenCalled()
  })

  it('cancel clears the timer and the pending patch', () => {
    const queue = createDebouncedPatch<Sample>(send, 300)
    queue.push({ a: 1 })
    queue.cancel()
    expect(vi.getTimerCount()).toBe(0)
    queue.push({ b: 'x' })
    vi.advanceTimersByTime(300)
    expect(send.mock.calls).toEqual([[{ b: 'x' }]])
  })

  it('does not mutate the pushed object', () => {
    const queue = createDebouncedPatch<Sample>(send, 300)
    const first = { a: 1 }
    queue.push(first)
    queue.push({ b: 'x' })
    queue.drop('a')
    expect(first).toEqual({ a: 1 })
  })
})
