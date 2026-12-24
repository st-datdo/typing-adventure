# Plan: Mục tiêu hằng ngày gộp việc ghi localStorage

Trạng thái: approved
Lesson/PR: phiếu Hub `20261224-muc-tieu-hang-ngay-gop-viec-gh`

## Mục tiêu
- Gõ phím không còn ghi localStorage đồng bộ mỗi lần; tiến độ được ghi gộp tối đa khoảng 2 giây một lần (AC-01).
- Không mất dữ liệu khi ẩn hoặc rời trang, khi đạt mục tiêu, khi tải lại, khi đăng xuất (AC-02 đến AC-05).
- `GameEngine` không cập nhật theo mỗi phím chỉ để vẽ vòng mục tiêu (AC-06, AC-07).
- Không làm: đổi luật trong `packages/game-engine`, sửa `useGameEngine.ts`, đồng bộ nhiều tab.

## File thay đổi
- `docs/plans/20261224-muc-tieu-hang-ngay-gop-viec-gh.md`: plan gốc của PTL, có Requirements AC-01..AC-07
- `docs/plans/20261224-gop-ghi-muc-tieu-hang-ngay.md`: plan này
- `typing-adventure/apps/web/src/lib/throttled-persist-storage.ts`: storage ghi gộp cuối nhịp, có `flush()`
- `typing-adventure/apps/web/src/lib/__tests__/throttled-persist-storage.test.ts`: test storage
- `typing-adventure/apps/web/src/stores/daily-goal-store.ts`: dùng storage mới, flush khi cần, selector cho vòng mục tiêu
- `typing-adventure/apps/web/src/stores/__tests__/daily-goal-store.test.ts`: test AC-01 đến AC-07
- `typing-adventure/apps/web/src/components/game/DailyGoalStatus.tsx`: nối store với `DailyGoalRing`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: dùng `DailyGoalStatus`, chỉ đăng ký giá trị nguyên thuỷ

## Interface chạm tới
- `createThrottledPersistStorage<S>(base: PersistStorage<S>, delayMs: number)`: `PersistStorage<S>` có thêm `flush()`
- `selectRingActiveMs(state, today)`: số ms hôm nay, làm tròn xuống theo giây

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run throttled-persist-storage daily-goal`: pass.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: 0 error.

## Lịch sử
- v1 2026-12-24 16:14: bản đầu.
