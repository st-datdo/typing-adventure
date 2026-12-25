import { expect, test, type Page, type Route } from '@playwright/test'
import { seedSettings } from './helpers/kr'

const json = (route: Route, data: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })

const reportFor = (days: number) => ({
  days,
  from: days === 7 ? '2026-12-19' : '2026-11-26',
  to: '2026-12-25',
  current: { games: days === 7 ? 12 : 48, activeDays: 5, avgWpm: 25, avgAccuracy: 91 },
  previous: { games: 10, activeDays: 5, avgWpm: 22, avgAccuracy: 93 },
  delta: { games: days === 7 ? 2 : 38, activeDays: 0, avgWpm: 3, avgAccuracy: -2 },
})

async function mockApi(page: Page): Promise<string[]> {
  const reads: string[] = []
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    (route) => {
      const url = new URL(route.request().url())
      if (url.pathname === '/api/auth/session') {
        return json(route, {
          user: { id: 'u1', name: 'Mom', email: 'mom@x.io' },
          expires: '2099-01-01T00:00:00.000Z',
        })
      }
      if (url.pathname === '/api/reports/progress') {
        reads.push(url.search)
        return json(route, {
          success: true,
          data: {
            student: { id: 'kid', name: 'Bé An', avatar: '🦊' },
            report: reportFor(Number(url.searchParams.get('days'))),
          },
        })
      }
      return json(route, { success: false, error: 'not mocked' }, 503)
    },
  )
  return reads
}

async function openReport(page: Page, settings: Record<string, unknown> = {}) {
  const reads = await mockApi(page)
  await seedSettings(page, { ageGroup: 'big', lang: 'vi', soundEnabled: false, ...settings })
  await page.goto('/report?student=kid')
  await expect(page.locator('.progress-report')).toBeVisible()
  return reads
}

async function printedPages(page: Page) {
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1')
  const boxes = [...pdf.matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/g)]
  return {
    count: (pdf.match(/\/Type\s*\/Page\b/g) ?? []).length,
    width: Number(boxes[0]?.[1]),
    height: Number(boxes[0]?.[2]),
  }
}

const around = (value: number, target: number) => expect(Math.abs(value - target)).toBeLessThan(3)

test.describe('progress report', () => {
  test('AC-01 switches between 7 and 30 days', async ({ page }) => {
    const reads = await openReport(page)
    const week = page.getByRole('button', { name: '7 ngày', exact: true })
    const month = page.getByRole('button', { name: '30 ngày', exact: true })
    const games = page.locator('[data-field="games"]')

    await expect(week).toHaveAttribute('aria-pressed', 'true')
    await expect(month).toHaveAttribute('aria-pressed', 'false')
    await expect(games).toHaveText('12')

    await month.click()
    await expect(month).toHaveAttribute('aria-pressed', 'true')
    await expect(week).toHaveAttribute('aria-pressed', 'false')
    await expect(games).toHaveText('48')

    await week.click()
    await expect(games).toHaveText('12')
    expect(reads).toContain('?days=7&student=kid')
    expect(reads).toContain('?days=30&student=kid')
  })

  test('AC-05 the print button opens the print dialog once', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __prints: number }
      w.__prints = 0
      window.print = () => {
        w.__prints += 1
      }
    })
    await openReport(page)
    await page.locator('.report-print').click()
    expect(await page.evaluate(() => (window as unknown as { __prints: number }).__prints)).toBe(1)
  })

  test('AC-05 prints one A4 portrait page', async ({ page }) => {
    await openReport(page)
    const pdf = await printedPages(page)
    expect(pdf.count).toBe(1)
    around(pdf.width, 595)
    around(pdf.height, 842)
  })

  test('AC-05 prints only the report, dark on white, from the dark theme', async ({ page }) => {
    await openReport(page, { theme: 'dark' })
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.progress-report')).toBeVisible()
    await expect(page.locator('.ui-topbar')).toBeHidden()
    await expect(page.locator('.report-periods')).toBeHidden()
    await expect(page.locator('.report-print')).toBeHidden()
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await expect(page.locator('.progress-report')).toHaveCSS(
      'background-color',
      'rgb(255, 255, 255)',
    )
    await expect(page.locator('[data-field="games"]')).toHaveCSS('color', 'rgb(15, 23, 42)')
  })

  test('AC-07 the report follows the chosen language', async ({ page }) => {
    await openReport(page, { lang: 'en' })
    await expect(page.getByRole('button', { name: '7 days', exact: true })).toBeVisible()
    await expect(page.locator('.progress-report')).toContainText('Games played')
  })

  test('AC-06 the certificate still prints on one A4 landscape page', async ({ page }) => {
    await mockApi(page)
    await seedSettings(page, { ageGroup: 'big', lang: 'vi', playerName: 'Bé An' })
    await page.addInitScript(() => {
      const best = { tier: 'gold', netWpm: 23, accuracy: 96, date: '2026-12-11' }
      localStorage.setItem(
        'typingAdventure_typingTest',
        JSON.stringify({ state: { bests: { easy: best } }, version: 0 }),
      )
    })
    await page.goto('/typing-test/certificate?level=easy')
    await expect(page.locator('.certificate')).toBeVisible()

    const pdf = await printedPages(page)
    expect(pdf.count).toBe(1)
    around(pdf.width, 842)
    around(pdf.height, 595)

    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.certificate')).toBeVisible()
    await expect(page.locator('.certificate-print')).toBeHidden()
    await expect(page.locator('.certificate-topbar')).toBeHidden()
  })
})
