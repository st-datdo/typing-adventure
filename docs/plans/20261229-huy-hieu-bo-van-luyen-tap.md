# Plan: Huy hiệu kỹ năng không tính ván luyện tập

Trạng thái: approved
Lesson/PR: phiếu Hub "Huy hiệu perfect, cps_5, combo_50, 3 sao mở được bằng văn bản tự nhập 2 ký tự, trái luật ván luyện tập"; plan gốc của PTL: `docs/plans/20261229-huy-hieu-perfect-cps-5-combo-5.md`

## Mục tiêu
- `perfect`, `three_star_all`, `combo_50`, `cps_5` chỉ mở bằng ván thường, ở cả máy khách và server.
- Ván luyện tập (`custom`, `weakPractice`) vẫn tính cho huy hiệu số ván và chuỗi ngày.
- Không làm: thu hồi huy hiệu đã mở, sửa dữ liệu cũ, thêm migration hay index.

## File thay đổi
- `docs/plans/20261229-huy-hieu-bo-van-luyen-tap.md`: plan này
- `docs/plans/20261229-huy-hieu-perfect-cps-5-combo-5.md`: plan gốc của PTL
- `typing-adventure/packages/game-engine/src/achievements.ts`: `checkAchievements` bỏ ván `practice` khỏi history trước khi xét
- `typing-adventure/packages/game-engine/src/__tests__/achievements.test.ts`: AC-01, AC-02
- `typing-adventure/apps/web/src/lib/achievement-evidence.ts`: `findTopSession` lọc `gameMode` luyện tập trong truy vấn
- `typing-adventure/apps/web/src/lib/__tests__/record-finished-game.test.ts`: AC-03
- `typing-adventure/apps/web/src/app/api/achievements/__tests__/achievements-check.test.ts`: AC-04, AC-05, AC-06
- `typing-adventure/apps/web/src/app/api/__tests__/achievements.int.test.ts`: AC-07

## Interface chạm tới
không (chữ ký `checkAchievements` và `POST /api/achievements/check` giữ nguyên)

## Cách kiểm
Từ `typing-adventure/`:
- `pnpm --filter @typing-adventure/game-engine exec vitest run achievements` → pass
- `pnpm --filter @typing-adventure/web exec vitest run achievements-check record-finished-game` → pass
- `pnpm typecheck`, `pnpm build` → 0 lỗi
- `pnpm --filter @typing-adventure/web test:integration achievements` → pass (cần `DATABASE_URL`)

## Lịch sử
- v1 2026-12-29 16:09: bản đầu.
