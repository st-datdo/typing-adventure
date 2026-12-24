# Plan: Đồng bộ huy hiệu lên server

Trạng thái: approved
Lesson/PR: L06

## Mục tiêu
- Huy hiệu được server xét từ DB, hiện ở trang hồ sơ và còn nguyên sau khi đăng nhập lại.
- API thành tích không tin `records`/`history` do client gửi.
- Không đổi schema, không thêm dependency, không sửa `useGameEngine.ts` hay trang hồ sơ.

## File thay đổi
- `docs/plans/20261224-wrapper-va-api-thanh-tich-khon.md`: plan gốc của PTL, có Requirements AC-01..AC-07.
- `docs/plans/20261224-dong-bo-huy-hieu.md`: plan này.
- `specs/AS/spec.md`: spec, gồm quy tắc và rủi ro của goalStreak.
- `typing-adventure/apps/web/src/lib/achievement-evidence.ts`: nạp dữ liệu xét huy hiệu từ DB.
- `typing-adventure/apps/web/src/lib/achievement-sync.ts`: đồng bộ khi đăng nhập và sau ván.
- `typing-adventure/apps/web/src/lib/api/achievements.ts`: check chỉ gửi `goalStreak`.
- `typing-adventure/apps/web/src/app/api/achievements/check/route.ts`: Zod, rate limit, xét từ DB.
- `typing-adventure/apps/web/src/stores/records-store.ts`: `setAchievements`.
- `typing-adventure/apps/web/src/stores/clear-user-stores.ts`: huỷ hiệu lực lượt đồng bộ đang chạy.
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: gọi hai hàm đồng bộ.
- `typing-adventure/apps/web/src/lib/__tests__/achievement-sync.test.ts`: AC-04, AC-05, AC-06.
- `typing-adventure/apps/web/src/app/api/achievements/__tests__/achievements-check.test.ts`: AC-01, AC-02, AC-03.
- `typing-adventure/apps/web/src/app/api/__tests__/achievements.int.test.ts`: AC-01, AC-07.
- `typing-adventure/apps/web/src/stores/__tests__/records-store-achievements.test.ts`: AC-04, AC-06.
- `typing-adventure/apps/web/e2e/achievements-sync.spec.ts`: AC-04, AC-05.

## Interface chạm tới
- `loadAchievementEvidence(userId, claimedGoalStreak)`: trả `{ records, history }` cho engine.
- `syncAchievementsOnLogin()`, `syncAchievementsAfterGame()`, `invalidateAchievementSync()`.
- `checkAchievementsApi(goalStreak: number)`; `setAchievements(ids: string[])` trong records-store.
- `POST /api/achievements/check`: body `{ goalStreak }`, thêm mã 400 và 429.

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: 0 error.
- `pnpm --filter @typing-adventure/web test:integration`: cần worktree có schema `wt_…`.
- `pnpm --filter @typing-adventure/web test:e2e achievements-sync.spec.ts`: 4 test pass.

## Lịch sử
- v1 2026-12-24 16:48: bản đầu.
