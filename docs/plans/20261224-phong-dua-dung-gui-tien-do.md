# Plan: Phòng đua dừng gửi tiến độ khi đã về đích

Trạng thái: approved
Lesson/PR: phiếu Hub, chi tiết ở `20261224-phong-dua-dung-vong-gui-tien-d.md`

## Mục tiêu
- Về đích xong, WPM và độ chính xác trên thẻ đứng yên, client không gửi thêm progress.
- Khi đang đua, client chỉ gửi progress theo nhịp 250ms, không gửi thêm ở mỗi phím.
- Không đổi server, contract event hay ngưỡng anti-cheat.

## File thay đổi
- `docs/plans/20261224-phong-dua-dung-gui-tien-do.md`: plan này
- `typing-adventure/apps/web/src/lib/multiplayer/race-reporter.ts`: vòng gửi 250ms và lần gửi finish
- `typing-adventure/apps/web/src/lib/multiplayer/player-updates.ts`: cập nhật người chơi khi về đích
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-reporter.test.ts`: AC-01, AC-02, AC-03, AC-04, AC-06
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/player-updates.test.ts`: AC-05
- `typing-adventure/apps/web/src/components/multiplayer/MultiplayerProvider.tsx`: handler player_finished gọi applyPlayerFinished
- `typing-adventure/apps/web/src/app/(multiplayer)/race/[roomId]/page.tsx`: gửi qua reporter, bỏ effect theo localIndex

## Interface chạm tới
- `PROGRESS_INTERVAL_MS`, `startRaceReporter({ startTime, read, onStats, sendProgress, sendFinish })` trả `{ finish, stop }`
- `applyPlayerFinished(players, { userId, wpm, accuracy }, textLength)`

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run src/lib/multiplayer`: pass
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: 0 error

## Lịch sử
- v1 2026-12-24 23:47: bản đầu.
