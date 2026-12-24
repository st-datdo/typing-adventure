# Plan: Huy hiệu mở ngay sau ván vừa đạt điều kiện

Trạng thái: approved
Lesson/PR: L06

## Mục tiêu
- Huy hiệu được xét bằng kỷ lục và lịch sử đã gồm ván vừa xong, không trễ một ván.
- Mỗi huy hiệu chỉ được lưu một lần.
- Không đổi điều kiện huy hiệu trong `game-engine`, không đổi timer và live stats.

## File thay đổi
- `docs/plans/20261224-usegameengine-xet-thanh-tich-b.md`: plan gốc của PTL, có Requirements AC-01..AC-07.
- `docs/plans/20261224-huy-hieu-mo-tre-mot-van.md`: plan này.
- `typing-adventure/apps/web/src/lib/record-finished-game.ts`: ghi kết quả ván rồi xét huy hiệu bằng state mới.
- `typing-adventure/apps/web/src/lib/__tests__/record-finished-game.test.ts`: AC-01, AC-02, AC-03, AC-05, AC-06, AC-07.
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`: effect kết thúc ván gọi `recordFinishedGame`.
- `typing-adventure/apps/web/src/stores/records-store.ts`: `unlockAchievements` chống trùng.
- `typing-adventure/apps/web/src/stores/__tests__/records-store.test.ts`: AC-04.

## Interface chạm tới
- Hàm mới `recordFinishedGame(level: Level, result: GameResult): string[]`, trả về id huy hiệu mới mở.

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run record-finished-game records-store`: đỏ ở commit `test:`, pass ở commit sửa code.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`: 0 error.

## Lịch sử
- v1 2026-12-24 16:21: bản đầu.
