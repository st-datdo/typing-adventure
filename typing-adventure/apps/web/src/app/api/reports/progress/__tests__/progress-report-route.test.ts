import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../route'

const { getSessionUser, findReportStudent, findReportDays } = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  findReportStudent: vi.fn(),
  findReportDays: vi.fn(),
}))

vi.mock('@/lib/auth', () => ({ getSessionUser }))
vi.mock('@/lib/report-access', () => ({ findReportStudent }))
vi.mock('@/lib/progress-report-query', () => ({ findReportDays }))

const VIEWER = { id: 'mom', email: 'mom@x.io', name: 'Mom', parentId: null }
const STUDENT = { id: 'kid', name: 'Bin', avatar: '🦊' }

async function read(query = '') {
  const res = await GET(new Request(`http://localhost/api/reports/progress${query}`))
  return { status: res.status, body: await res.json() }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-24T17:00:00.000Z') })
  getSessionUser.mockReset().mockResolvedValue(VIEWER)
  findReportStudent.mockReset().mockResolvedValue(STUDENT)
  findReportDays.mockReset().mockResolvedValue([])
})

afterEach(() => {
  vi.useRealTimers()
})

describe('GET /api/reports/progress', () => {
  it('AC-04: answers 401 to a guest without reading data', async () => {
    getSessionUser.mockResolvedValue(null)
    expect(await read('?student=kid')).toEqual({
      status: 401,
      body: { success: false, error: 'Unauthorized' },
    })
    expect(findReportStudent).not.toHaveBeenCalled()
    expect(findReportDays).not.toHaveBeenCalled()
  })

  it.each(['8', 'abc', '', '0', '-7', '7.0', '07', '3650'])(
    'AC-01: days=%s answers 400',
    async (days) => {
      const { status, body } = await read(`?days=${days}`)
      expect(status).toBe(400)
      expect(body.success).toBe(false)
      expect(findReportDays).not.toHaveBeenCalled()
    },
  )

  it.each([
    ['', 7, '2026-12-19', '2026-12-12'],
    ['?days=7', 7, '2026-12-19', '2026-12-12'],
    ['?days=30', 30, '2026-11-26', '2026-10-27'],
  ])('AC-01: "%s" reports %i Vietnam days', async (query, days, from, previousFrom) => {
    const { status, body } = await read(query)
    expect(status).toBe(200)
    expect(body.data.report).toMatchObject({ days, from, to: '2026-12-25' })
    expect(findReportDays).toHaveBeenCalledWith('kid', previousFrom, '2026-12-25')
  })

  it('AC-04: without student the viewer reads their own report', async () => {
    await read()
    expect(findReportStudent).toHaveBeenCalledWith(VIEWER, 'mom')
    await read('?student=kid')
    expect(findReportStudent).toHaveBeenLastCalledWith(VIEWER, 'kid')
  })

  it('AC-04: a hidden student answers 404 without reading games', async () => {
    findReportStudent.mockResolvedValue(null)
    expect(await read('?student=other')).toEqual({
      status: 404,
      body: { success: false, error: 'Student not found' },
    })
    expect(findReportDays).not.toHaveBeenCalled()
  })

  it.each([
    ['access', findReportStudent],
    ['query', findReportDays],
  ])('AC-04: a database error in %s answers 500 with a generic message', async (_name, mock) => {
    mock.mockRejectedValue(new Error('secret db detail'))
    expect(await read()).toEqual({
      status: 500,
      body: { success: false, error: 'Failed to fetch progress report' },
    })
  })
})
