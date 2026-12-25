# Plan: Bảng "Active Race Rooms" của admin đọc phòng từ bộ nhớ

Trạng thái: approved
Lesson/PR: phiếu "Bảng Active Race Rooms của admin luôn trống vì phòng đang đua chỉ nằm trong bộ nhớ, không có trong DB"

## Mục tiêu
- `GET /api/admin/stats` trả các phòng WAITING/COUNTDOWN/RACING đang có trong bộ nhớ, `playerCount` là số người trong phòng lúc gọi.
- Route nằm trong bundle của Next, gateway nạp qua tsx, nên hai bên nối nhau qua `globalThis`.
- Không làm: ghi phòng đang chờ vào DB, migration, đổi event socket, sửa `page.tsx`, tự làm mới dashboard.

## File thay đổi
- `docs/plans/20261225-bang-active-race-rooms-cua-adm.md`: plan của PTL, có bảng Requirements AC-01..AC-07
- `docs/plans/20261225-phong-dua-dang-hoat-dong-admin.md`: plan này
- `typing-adventure/apps/web/src/lib/multiplayer/active-rooms.ts`: cầu nối qua `globalThis`
- `typing-adventure/apps/web/src/lib/multiplayer/race-room.ts`: thêm `listActiveRooms`
- `typing-adventure/apps/web/src/lib/multiplayer/socket-gateway.ts`: đăng ký nguồn phòng
- `typing-adventure/apps/web/src/app/api/admin/stats/route.ts`: bỏ truy vấn RaceRoom, đọc qua cầu nối
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/active-rooms.test.ts`: unit test
- `typing-adventure/apps/web/src/app/api/admin/stats/__tests__/admin-stats-rooms.test.ts`: unit test route với gateway
- `typing-adventure/apps/web/src/app/api/__tests__/admin-stats.int.test.ts`: đổi `failOn` sang `User.count`

## Interface chạm tới
- Hàm mới `listActiveRooms(): ActiveRoomSummary[]`, `publishActiveRooms(source)`, `readActiveRooms(): ActiveRoomSummary[]`.
- Route HTTP giữ nguyên các khoá của phản hồi.

## Cách kiểm
Từ `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run active-rooms admin-stats-rooms race-room socket-gateway`: pass
- `pnpm typecheck`, `pnpm lint` (0 lỗi), `pnpm test`, `pnpm build`
- `pnpm --filter @typing-adventure/web test:integration` khi có DB schema `wt_*`
- `dev:ws`: hai người vào phòng, dashboard admin hiện 2/4 và đúng trạng thái

## Lịch sử
- v1 2026-12-25 04:02: bản đầu.
