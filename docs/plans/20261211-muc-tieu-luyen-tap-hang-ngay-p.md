# Plan: Mục tiêu luyện gõ hằng ngày (phút/ngày) + vòng tiến độ + tuỳ chọn khoá game

Trạng thái: approved
Lesson/PR: Hub task 1a7b997f (đề xuất "Tìm hiểu thị trường") · BACKLOG: không

## Mục tiêu
- Trẻ/phụ huynh đặt mục tiêu 5–60 phút/ngày (nấc 5, mặc định 10) trong Cài đặt. Chỉ tính thời gian gõ thật ở màn gõ chính (classic, lesson, timeAttack, challenge): mỗi phím cộng khoảng cách tới phím trước nếu ≤ 10 giây, ngừng lâu hơn thì không tính. Mini-game (`/games`) và chế độ Little không được tính.
- Trang chủ (GameEngine, nhóm tuổi kid/big) có vòng tiến độ "x/y phút" và chuỗi ngày đạt mục tiêu 🔥. Khi đạt lần đầu trong ngày: tiếng `fanfare` và vòng nhấp nháy, có `aria-live` báo. Thêm 2 huy hiệu "Đạt mục tiêu 3 ngày" và "Đạt mục tiêu 7 ngày".
- Tuỳ chọn "Khoá Đua tốc độ, Thử thách và mini-game cho đến khi đạt mục tiêu" (mặc định tắt). Khi bật và hôm nay chưa đạt: SideNav ẩn 2 chế độ đó và hiện gợi ý 🔒, `/games` hiện thông báo khoá thay cho thẻ game.
- Cài đặt lưu localStorage cho khách. Người đã đăng nhập thì lưu thêm vào `User.settings`: đó là cột JSON, nên **không cần migration**. Tiến độ trong ngày chỉ lưu localStorage.

## Requirements
| ID | EARS | Test |
|---|---|---|
| DG-01 | WHEN có một phím được gõ ở màn gõ chính THE SYSTEM SHALL cộng vào `activeMs` hôm nay đúng khoảng cách tới phím trước nếu khoảng đó ≤ `DAILY_GOAL_IDLE_MS` (10 000 ms), và cộng 0 nếu khoảng > 10 000 ms hoặc đây là phím đầu tiên | `packages/game-engine/src/__tests__/daily-goal.test.ts` |
| DG-02 | WHEN `today` khác `progress.date` THE SYSTEM SHALL bắt đầu ngày mới với `activeMs = 0`, `lastKeyAt` = phím hiện tại, và giữ nguyên `goalStreak` và `lastGoalDate` | `packages/game-engine/src/__tests__/daily-goal.test.ts` |
| DG-03 | WHEN đặt `dailyGoalMinutes` THE SYSTEM SHALL chỉ giữ bội số của 5 trong khoảng 5..60: `clampDailyGoal` (7→5, 8→10, 0→5, 99→60, NaN/không phải số→10), store lưu giá trị đã kẹp; với giá trị không hợp lệ (7, 65, "10") `PUT /api/users/me/settings` trả 400 | `daily-goal.test.ts`, `apps/web/src/stores/__tests__/settings-daily-goal.test.ts`, `apps/web/src/app/api/users/me/settings/__tests__/settings-daily-goal.test.ts` |
| DG-04 | WHEN `activeMs` hôm nay lần đầu ≥ `goalMinutes × 60 000` THE SYSTEM SHALL trả `justReached = true` đúng một lần trong ngày và đặt `goalStreak` = cũ + 1 nếu `lastGoalDate` là hôm qua, nếu không thì 1; `currentGoalStreak` trả 0 khi `lastGoalDate` cũ hơn hôm qua | `daily-goal.test.ts` |
| DG-05 | WHEN `goalStreak` ≥ 3 (hoặc ≥ 7) THE SYSTEM SHALL mở khoá huy hiệu `goal_3` (hoặc `goal_7`); `ACHIEVEMENTS` có 18 mục, mục mới có key i18n ở cả `vi` và `en` | `packages/game-engine/src/__tests__/achievements.test.ts` |
| DG-06 | WHERE `lockGamesUntilGoal` bật, WHILE hôm nay chưa đạt mục tiêu, THE SYSTEM SHALL coi `timeAttack`, `challenge`, `miniGames` là bị khoá và `classic`, `lesson` không bị khoá; nếu tắt hoặc đã đạt thì không khoá gì. Store mặc định `false` và gửi `{ lockGamesUntilGoal }` lên server khi đã đăng nhập; API trả 400 nếu giá trị không phải boolean | `daily-goal.test.ts`, `settings-daily-goal.test.ts` (store, API) |
| DG-07 | WHEN hiển thị vòng tiến độ THE SYSTEM SHALL render `role="progressbar"` có `aria-valuenow` = min(100, floor(activeMs / goalMs × 100)), nhãn "x/y" phút, `data-done="true"` khi đạt 100% | `apps/web/src/components/__tests__/daily-goal-ring.test.tsx` |

## Ngoài phạm vi
- Đồng bộ tiến độ trong ngày và `goalStreak` lên DB, nên đổi thiết bị sẽ mất tiến độ hôm nay. Không thêm bảng hay cột Prisma. Route `api/achievements/check` phía server không mở khoá được `goal_3`/`goal_7` vì không biết `goalStreak`; huy hiệu chỉ mở ở client.
- Không có PIN phụ huynh cho công tắc khoá (trẻ vẫn tự tắt được trong Cài đặt). Không có tuỳ chọn tắt hẳn mục tiêu. Không làm mục tiêu theo số từ.
- Không tính thời gian ở mini-game, chế độ Little hay multiplayer. Không đổi `dayStreak` hiện có.
- Không làm dashboard lớp học hay mục tiêu do giáo viên đặt.

## Hành vi không đổi
- `dayStreak` vẫn tăng theo ngày có chơi (records-store, `api/sessions`): test hồi quy `packages/game-engine/src/__tests__/achievements.test.ts` (streak_3/7/30).
- `isModeAllowed` theo nhóm tuổi giữ nguyên, khoá mục tiêu chỉ áp thêm sau nó: `packages/game-engine/src/__tests__/little-content.test.ts` (đang test `isModeAllowed`).
- Các khoá settings cũ (effectsLevel, theme…) vẫn hợp lệ: `apps/web/src/app/api/users/me/settings/__tests__/settings-effects.test.ts`, `apps/web/src/stores/__tests__/settings-effects.test.ts`.
- Với `ageGroup = 'little'` vẫn vào `LittleMode`, không hiện vòng tiến độ.

## File thay đổi
Test (vai test-writer):
- `typing-adventure/packages/game-engine/src/__tests__/daily-goal.test.ts`: mới, DG-01..04, DG-06
- `typing-adventure/packages/game-engine/src/__tests__/achievements.test.ts`: sửa số lượng 16→18, thêm DG-05
- `typing-adventure/apps/web/src/stores/__tests__/settings-daily-goal.test.ts`: mới, DG-03 store, DG-06 store
- `typing-adventure/apps/web/src/app/api/users/me/settings/__tests__/settings-daily-goal.test.ts`: mới, DG-03/DG-06 API
- `typing-adventure/apps/web/src/components/__tests__/daily-goal-ring.test.tsx`: mới, DG-07

Code (vai implementer):
- `typing-adventure/packages/game-engine/src/daily-goal.ts`: mới, gồm hằng `DAILY_GOAL_MIN/MAX/STEP/DEFAULT/IDLE_MS` và các hàm `emptyDailyGoal`, `addTypingTime`, `clampDailyGoal`, `settleDailyGoal`, `isDailyGoalMet`, `dailyGoalPercent`, `currentGoalStreak`, `isLockedByGoal`
- `typing-adventure/packages/game-engine/src/types.ts`: thêm `DailyGoalProgress`, `GoalLockTarget`, `UserRecord.goalStreak?: number`
- `typing-adventure/packages/game-engine/src/achievements.ts`: thêm `goal_3`, `goal_7`
- `typing-adventure/packages/game-engine/src/index.ts`: export các hàm/type mới
- `typing-adventure/packages/i18n/src/vi.ts`: key mới (goal*, achGoal3/7*)
- `typing-adventure/packages/i18n/src/en.ts`: key mới tương ứng
- `typing-adventure/apps/web/src/stores/settings-store.ts`: thêm `dailyGoalMinutes`, `lockGamesUntilGoal` cùng setter, `loadFromServer`, DEFAULTS
- `typing-adventure/apps/web/src/stores/daily-goal-store.ts`: mới, zustand persist `typingAdventure_dailyGoal`, có `recordKeystroke(now, today, goalMinutes) → justReached`, `clearAll`
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`: gọi `recordKeystroke` trong `handleKeypress`, đạt thì `play('fanfare')` và bật cờ ăn mừng; truyền `goalStreak` vào `checkAchievements`
- `typing-adventure/apps/web/src/components/game/DailyGoalRing.tsx`: mới, vòng SVG, chuỗi 🔥, aria-live
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: đặt vòng vào `TopBar end`; effect reset sang classic khi mode đang chọn bị khoá; `clearAll` khi đăng xuất
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`: lọc mode bị khoá, hiện gợi ý 🔒
- `typing-adventure/apps/web/src/components/settings/SettingsPanel.tsx`: thanh trượt 5–60 bước 5, công tắc khoá
- `typing-adventure/apps/web/src/components/games/GamesHub.tsx`: thông báo khoá thay cho thẻ game khi bị khoá
- `typing-adventure/apps/web/src/app/api/users/me/settings/route.ts`: zod `dailyGoalMinutes` (int, 5..60, multipleOf 5), `lockGamesUntilGoal` (boolean)
- `typing-adventure/apps/web/src/styles/game.css`: style vòng và hiệu ứng pulse (tắt khi `prefers-reduced-motion`)
- `docs/plans/daily-goal.md`: plan này

## Interface chạm tới
- Export mới của `@typing-adventure/game-engine`: hằng `DAILY_GOAL_MIN=5`, `DAILY_GOAL_MAX=60`, `DAILY_GOAL_STEP=5`, `DAILY_GOAL_DEFAULT=10`, `DAILY_GOAL_IDLE_MS=10000`; type `DailyGoalProgress { date: string; activeMs: number; lastKeyAt: number | null; goalStreak: number; lastGoalDate: string | null }`, `GoalLockTarget = GameMode | 'miniGames'`; các hàm `emptyDailyGoal(): DailyGoalProgress`, `addTypingTime(p, now: number, today: string): DailyGoalProgress`, `clampDailyGoal(v: unknown): number`, `settleDailyGoal(p, goalMinutes, today): { progress; justReached: boolean }`, `isDailyGoalMet(p, today): boolean`, `dailyGoalPercent(p, goalMinutes, today): number`, `currentGoalStreak(p, today): number`, `isLockedByGoal(target: GoalLockTarget, lockEnabled: boolean, goalMet: boolean): boolean`.
- `UserRecord.goalStreak?: number` là trường tuỳ chọn, nên code cũ không phải sửa.
- `PUT /api/users/me/settings` nhận thêm `dailyGoalMinutes`, `lockGamesUntilGoal`; response vẫn qua `ok()`/`err()`.
- localStorage có thêm key `typingAdventure_dailyGoal`. Không thêm env hay dependency, không có migration DB.
- Ngày tính theo giờ địa phương: dùng `localToday()` có sẵn ở `apps/web/src/lib/little/today.ts`. "Hôm qua" tính thuần trong engine từ chuỗi `YYYY-MM-DD` (Date.UTC).

## Cách kiểm
```bash
cd typing-adventure
pnpm --filter @typing-adventure/game-engine exec vitest run daily-goal achievements
pnpm --filter @typing-adventure/web exec vitest run settings-daily-goal daily-goal-ring settings-effects
pnpm test && pnpm typecheck && pnpm lint      # 0 lỗi lint
bash ../scripts/ci/check-tdd-commits.sh origin/main HEAD
```
- Pha test-writer: các test DG-* phải đỏ đúng lý do (không import được `../daily-goal`, độ dài ACHIEVEMENTS khác 18, store thiếu `dailyGoalMinutes`, API trả 200 thay vì 400, không có `DailyGoalRing`).
- Pha implementer: tất cả xanh. Thử tay bằng `pnpm dev`: gõ ở classic thì vòng tăng, dừng quá 10 giây thì vòng đứng; đặt mục tiêu 5 phút, gõ đủ thì nghe fanfare và streak = 1; bật khoá thì SideNav mất Đua tốc độ/Thử thách và `/games` hiện 🔒.
- Commit: `test(daily-goal): DG-01..DG-07` (gồm plan), sau đó `feat(daily-goal): ...` (không sửa file test).

## Lịch sử
- v1 2026-12-11 15:35: bản đầu.
- 11/12/2026: duyệt
- v2 2026-12-11 16:30: implementer thêm export `goalPercentOf(activeMs, goalMinutes)` (DailyGoalRing dùng, `dailyGoalPercent` gọi lại) và `activeMsToday(p, today)` vào `daily-goal.ts` để web không tự viết lại luật ngày; `.games-locked` đặt trong `game.css`.
- v3 2026-12-25 03:00: phạm vi mở rộng thêm Bản đồ phiêu lưu (`/adventure`), xem `docs/plans/20261225-ban-do-tinh-muc-tieu-ngay.md`. Mini-game, Little và multiplayer vẫn không được tính.
