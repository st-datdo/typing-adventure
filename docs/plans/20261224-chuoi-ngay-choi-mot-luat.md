# Plan: Chuỗi ngày chơi dùng một luật, theo ngày Việt Nam

Trạng thái: approved
Lesson/PR: phiếu "Luật chuỗi ngày chơi bị chép ở store và API"

## Mục tiêu
- `dayStreak` được tính bằng một hàm trong engine, theo ngày Việt Nam (UTC+7) ở cả client và server.
- Lịch sử và trang hồ sơ hiện chuỗi 0 khi bé đã nghỉ từ hai ngày.
- Không đổi mục tiêu hằng ngày, không đổi schema, không thêm dependency, không tính lại chuỗi cũ trong DB.

## File thay đổi
- `docs/plans/20261224-luat-chuoi-ngay-choi-bi-chep-o.md`: plan gốc của PTL, có Requirements AC-01..AC-07.
- `docs/plans/20261224-chuoi-ngay-choi-mot-luat.md`: plan này.
- `typing-adventure/packages/game-engine/src/day-streak.ts`: hai hàm chuỗi ngày.
- `typing-adventure/packages/game-engine/src/daily-goal.ts`: export `previousDay`.
- `typing-adventure/packages/game-engine/src/index.ts`: export hai hàm mới.
- `typing-adventure/packages/game-engine/src/__tests__/day-streak.test.ts`: AC-01.
- `typing-adventure/apps/web/src/stores/records-store.ts`: dùng hàm engine, đổi timestamp server sang ngày Việt Nam.
- `typing-adventure/apps/web/src/stores/__tests__/records-store-day-streak.test.ts`: AC-03, AC-05.
- `typing-adventure/apps/web/src/app/api/sessions/route.ts`: dùng hàm engine.
- `typing-adventure/apps/web/src/app/api/sessions/__tests__/sessions-day-streak.test.ts`: AC-04.
- `typing-adventure/apps/web/src/app/api/users/[id]/route.ts`: trả chuỗi hiện tại, ẩn `lastPlayDate`.
- `typing-adventure/apps/web/src/app/api/users/[id]/__tests__/public-profile-streak.test.ts`: AC-07.
- `typing-adventure/apps/web/src/components/history/HistoryPanel.tsx`: hiện chuỗi hiện tại.
- `typing-adventure/apps/web/src/components/history/__tests__/HistoryPanel.test.tsx`: AC-06.
- `typing-adventure/apps/web/src/lib/achievement-evidence.ts`: `lastPlayDate` còn lấy theo UTC (mục Rủi ro của plan gốc yêu cầu kiểm lại).

## Interface chạm tới
- `nextDayStreak(streak, lastPlayDay, today): number`
- `currentDayStreak(streak, lastPlayDay, today): number`
- `GET /api/users/[id]`: `records.dayStreak` là chuỗi hiện tại, dạng response không đổi.

## Cách kiểm
Trong `typing-adventure/`:
- `TZ=UTC pnpm test` và `TZ=Asia/Ho_Chi_Minh pnpm test`: đều qua.
- `pnpm typecheck`, `pnpm lint`, `pnpm build`: 0 error.

## Lịch sử
- v1 2026-12-24 23:57: bản đầu.
