# Plan: Trang đua dùng luật gõ và công thức WPM của game-engine

Trạng thái: approved
Lesson/PR: phiếu Hub, chi tiết ở `20261225-trang-dua-tu-viet-lai-luat-go.md`

## Mục tiêu
- Chế độ đua lấy luật gõ phím từ `processKeypress`, WPM và độ chính xác từ `calculateLiveStats`.
- Hành vi người chơi thấy không đổi; giữ nguyên cơ chế gửi tiến độ của race-reporter.
- Không sửa `packages/game-engine`, server hay contract event.

## File thay đổi
- `docs/plans/20261224-trang-dua-dung-game-engine.md`: plan này
- `docs/plans/20261225-trang-dua-tu-viet-lai-luat-go.md`: plan chi tiết của PTL
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-session.test.ts`: AC-01 đến AC-05
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-reporter.test.ts`: `read()` theo interface mới, thêm test với state gõ thật
- `typing-adventure/apps/web/src/lib/multiplayer/race-session.ts`: hàm thuần nối trang đua với engine
- `typing-adventure/apps/web/src/lib/multiplayer/race-reporter.ts`: công thức WPM chép tay đã chuyển từ trang sang đây ở phiếu trước, thay bằng `getRaceStats`
- `typing-adventure/apps/web/src/app/(multiplayer)/race/[roomId]/page.tsx`: bỏ logic tự viết, dùng race-session

## Interface chạm tới
- `createRaceState(text, level, startTime)`, `getRaceStats(state, now)`, `typeRaceKey(state, char, now)`
- `startRaceReporter({ read, onStats, sendProgress, sendFinish })`: `read()` trả `GameState`, bỏ `startTime` và `RaceTypingSnapshot`

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run src/lib/multiplayer`: pass, các kiểm tra cũ trong `race-reporter.test.ts` giữ nguyên
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: 0 error

## Lịch sử
- v1 2026-12-25 00:22: bản đầu.
- v2 2026-12-25 00:30: theo review PR, reporter đọc thẳng `GameState` thay vì dựng state giả mỗi nhịp.
