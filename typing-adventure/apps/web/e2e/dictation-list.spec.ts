import { expect, test, type Page } from '@playwright/test'
import { seedSettings } from './helpers/kr'

const dialog = (page: Page) => page.getByRole('dialog')
const input = (page: Page) => page.locator('#dictation-list-text')
const info = (page: Page) => page.locator('.dictation-list-info')

const openList = async (page: Page) => {
  await page.getByRole('button', { name: 'Danh sách từ của con' }).click()
  await expect(dialog(page)).toBeVisible()
}

const saveList = async (page: Page, text: string) => {
  await openList(page)
  await input(page).fill(text)
  await page.getByRole('button', { name: 'Lưu danh sách' }).click()
  await expect(dialog(page)).toHaveCount(0)
}

test.beforeEach(async ({ page }) => {
  await seedSettings(page, { ageGroup: 'kid', lang: 'vi', soundEnabled: true })
  await page.goto('/games')
  await page.locator('.games-card', { hasText: 'Nghe-chép' }).click()
  await page.locator('.games-intro').waitFor()
})

test('AC-02 saving the list returns to the intro with the word count', async ({ page }) => {
  await saveList(page, 'cat, dog, school')
  await expect(info(page)).toContainText('Đang dùng 3 từ của con')
  await expect(page.locator('.games-intro').getByRole('button', { name: 'Bắt đầu' })).toBeVisible()
})

test('AC-03 AC-04 the counter and the save button follow the typed words', async ({ page }) => {
  await openList(page)
  const counter = dialog(page).getByRole('status')
  const save = page.getByRole('button', { name: 'Lưu danh sách' })
  await expect(counter).toHaveText('0/30 từ')
  await expect(save).toBeDisabled()
  await input(page).fill('Cat, dog CAT cá x2y sun')
  await expect(counter).toHaveText('3/30 từ')
  await expect(save).toBeEnabled()
  await input(page).fill('mèo chó')
  await expect(counter).toHaveText('0/30 từ')
  await expect(dialog(page)).toContainText('Không có từ tiếng Anh nào hợp lệ')
  await expect(save).toBeDisabled()
})

const closeWays: [string, (page: Page) => Promise<void>][] = [
  ['Hủy', (page) => dialog(page).getByRole('button', { name: 'Hủy' }).click()],
  ['✕', (page) => dialog(page).getByRole('button', { name: 'Đóng' }).click()],
  ['the backdrop', (page) => page.locator('.ui-overlay').click({ position: { x: 5, y: 5 } })],
]

for (const [name, close] of closeWays) {
  test(`AC-05 closing with ${name} keeps the saved list`, async ({ page }) => {
    await saveList(page, 'cat, dog, school')
    await openList(page)
    await expect(input(page)).toHaveValue('cat, dog, school')
    await input(page).fill('sun')
    await close(page)
    await expect(dialog(page)).toHaveCount(0)
    await expect(info(page)).toContainText('Đang dùng 3 từ của con')
    await openList(page)
    await expect(input(page)).toHaveValue('cat, dog, school')
  })
}
