import { expect, test, type Page, type Route } from '@playwright/test'

const PLAYED_AT = '2026-12-20T03:00:00.000Z'
const SETTLE_MS = 700
const VIEWER = { id: 'viewer', name: 'Bin', email: 'bin@x.io' }
const NOTE = 'Kết bạn để xem hồ sơ đầy đủ'

const RECORDS = {
  bestWpm: { easy: 41 },
  bestAccuracy: { easy: 97 },
  bestScore: { easy: 500 },
  totalGames: 12,
  totalWords: 340,
}

const LIMITED = {
  id: 'kid',
  name: 'Min***',
  avatar: '🐯',
  records: RECORDS,
  achievements: [{ achievementId: 'first_game' }],
  limited: true,
}

const FULL = {
  ...LIMITED,
  name: 'Minh Anh',
  createdAt: PLAYED_AT,
  records: { ...RECORDS, dayStreak: 5, maxDayStreak: 9 },
  achievements: [{ achievementId: 'first_game', unlockedAt: PLAYED_AT }],
  raceResults: [
    {
      wpm: 38,
      accuracy: 96,
      position: 1,
      finishTime: 40,
      createdAt: PLAYED_AT,
      room: { code: 'ABC', level: 'easy', maxPlayers: 4, _count: { results: 3 } },
    },
  ],
  limited: false,
}

const GAMES = [
  {
    wpm: 30,
    accuracy: 97,
    score: 500,
    level: 'easy',
    gameMode: 'classic',
    createdAt: PLAYED_AT,
  },
]

const json = (route: Route, data: unknown, status = 200) =>
  route
    .fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) })
    .catch(() => undefined)

interface Mock {
  profile: typeof LIMITED | typeof FULL
  signedIn: boolean
  isFriend?: boolean
}

async function openProfile(page: Page, { profile, signedIn, isFriend = false }: Mock) {
  const paths: string[] = []
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const path = new URL(route.request().url()).pathname
      paths.push(path)
      if (path === '/api/auth/session') {
        return json(route, signedIn ? { user: VIEWER, expires: '2099-01-01T00:00:00.000Z' } : null)
      }
      if (path === '/api/users/kid') return json(route, { success: true, data: profile })
      if (path === '/api/users/kid/sessions') {
        return profile.limited
          ? json(route, { success: false, error: 'Forbidden' }, 403)
          : json(route, { success: true, data: GAMES })
      }
      if (path === '/api/friends') {
        return json(route, { success: true, data: isFriend ? [{ id: 'kid' }] : [] })
      }
      if (path === '/api/friends/requests') {
        return json(route, { success: true, data: { received: [], sent: [] } })
      }
      return json(route, { success: true, data: {} })
    },
  )
  await page.goto('/profile/kid')
  await expect(page.locator('.profile-name-lg')).toHaveText(profile.name, { timeout: 20_000 })
  await page.waitForTimeout(SETTLE_MS)
  return { paths, errors }
}

test.describe('AC-05 limited profile', () => {
  for (const signedIn of [false, true]) {
    const viewer = signedIn ? 'a signed-in stranger' : 'a guest'
    test(`shows ${viewer} only the public parts`, async ({ page }) => {
      const { paths, errors } = await openProfile(page, { profile: LIMITED, signedIn })
      await expect(page.locator('.profile-avatar-lg')).toHaveText('🐯')
      await expect(page.getByText(NOTE)).toBeVisible()
      await expect(page.getByText('Tổng trận')).toBeVisible()
      await expect(page.getByText('Kỷ lục theo cấp độ')).toBeVisible()
      await expect(page.getByText('Thành tựu (1/')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Kết bạn' })).toHaveCount(signedIn ? 1 : 0)
      for (const hidden of [
        'Tham gia:',
        'Max Streak',
        'Streak hiện tại',
        '20 trận gần nhất',
        'Lịch sử đua',
        'Invalid Date',
      ]) {
        await expect(page.getByText(hidden)).toHaveCount(0)
      }
      expect(paths).toContain('/api/users/kid')
      expect(paths).not.toContain('/api/users/kid/sessions')
      expect(errors).toEqual([])
    })
  }
})

test.describe('AC-06 full profile', () => {
  test('shows a friend every part and no limited note', async ({ page }) => {
    const { paths, errors } = await openProfile(page, {
      profile: FULL,
      signedIn: true,
      isFriend: true,
    })
    for (const visible of [
      'Tham gia: 20/12/2026',
      'Max Streak',
      'Streak hiện tại',
      '20 trận gần nhất',
      'Lịch sử đua',
    ]) {
      await expect(page.getByText(visible)).toBeVisible()
    }
    await expect(page.locator('.profile-stat-value--streak')).toHaveText('9')
    await expect(page.locator('.profile-stat-value--today')).toHaveText('5')
    await expect(page.locator('.profile-chart-bar')).toHaveCount(1)
    await expect(page.getByText(NOTE)).toHaveCount(0)
    expect(paths).toContain('/api/users/kid/sessions')
    expect(errors).toEqual([])
  })
})
