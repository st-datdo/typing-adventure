# Plan: Thống kê admin gộp số liệu theo ngày trong DB

Trạng thái: approved
Lesson/PR: Hub, plan gốc của PTL: `docs/plans/20261224-trang-thong-ke-admin-gop-so-li.md`

## Mục tiêu

- Số ván, WPM trung bình, người dùng mới theo ngày và DAU/WAU/MAU được tính trong Postgres, không tải mọi dòng về Node.
- JSON của `GET /api/admin/stats` giữ nguyên, ngày vẫn tính theo UTC.
- Có index `GameSession(createdAt)` cho các truy vấn lọc theo thời gian.
- Không làm: sửa nhãn ngày khi server không chạy UTC, tối ưu count/avg toàn bảng.

## File thay đổi

- `typing-adventure/apps/web/src/lib/admin-stats-query.ts`: ba truy vấn SQL
- `typing-adventure/apps/web/src/app/api/admin/stats/route.ts`: gọi truy vấn mới
- `typing-adventure/apps/web/src/app/api/__tests__/admin-stats.int.test.ts`: integration test
- `typing-adventure/packages/db/prisma/schema.prisma`: index mới trên GameSession
- `typing-adventure/packages/db/prisma/migrations/20261224130000_game_session_created_at_index/migration.sql`: tạo index

## Interface chạm tới

- `findDailySessionStats({ rangeStart, lastDay })`
- `countDailyNewUsers({ rangeStart, lastDay })`
- `countActiveUsers({ todayStart, weekAgo, monthAgo })`

## Cách kiểm

- `pnpm typecheck`, `pnpm lint`, `pnpm test`: không lỗi.
- `prisma migrate deploy` rồi `pnpm --filter @typing-adventure/web test:integration` với `TZ=UTC` và `TZ=Asia/Ho_Chi_Minh`: xanh.
- `prisma migrate status` không còn migration chờ, `prisma migrate diff` từ DB sang schema.prisma không có khác biệt.

## Lịch sử

- v1 2026-12-24 23:34: bản đầu.
