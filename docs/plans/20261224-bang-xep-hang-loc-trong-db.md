# Plan: Bảng xếp hạng lọc điểm cao nhất trong DB

Trạng thái: approved
Lesson/PR: Hub, plan gốc của PTL: `docs/plans/20261224-bang-xep-hang-chon-diem-cao-nh.md`

## Mục tiêu

- Lọc trùng, sắp xếp, phân trang và đếm người chơi của bảng xếp hạng chạy trong Postgres, không tải mọi ván về Node.
- Định dạng JSON của hai route giữ nguyên.
- Không làm: rate limit cho route công khai, bảng điểm cao nhất riêng.

## File thay đổi

- `typing-adventure/apps/web/src/lib/leaderboard-query.ts`: hai truy vấn SQL dùng chung
- `typing-adventure/apps/web/src/app/api/leaderboard/route.ts`: gọi truy vấn mới
- `typing-adventure/apps/web/src/app/api/leaderboard/friends/route.ts`: gọi truy vấn mới
- `typing-adventure/apps/web/src/app/api/leaderboard/__tests__/leaderboard-routes.test.ts`: unit test
- `typing-adventure/apps/web/src/app/api/__tests__/leaderboard-query.int.test.ts`: integration test
- `typing-adventure/packages/db/prisma/schema.prisma`: index mới trên GameSession
- `typing-adventure/packages/db/prisma/migrations/20261224120000_leaderboard_index/migration.sql`: tạo index

## Interface chạm tới

- `findBestSessions({ mode, level, periodStart?, userIds?, limit, offset })`
- `countRankedUsers({ mode, level, periodStart? })`

## Cách kiểm

- `pnpm typecheck`, `pnpm lint`, `pnpm test`: không lỗi.
- `prisma migrate deploy` rồi `pnpm --filter @typing-adventure/web test:integration` với DATABASE_URL có `schema=wt_<slug>`: xanh.

## Lịch sử

- v1 2026-12-24 12:14: bản đầu.
