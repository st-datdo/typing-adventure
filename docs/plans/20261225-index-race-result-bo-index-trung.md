# Plan: Index RaceResult theo userId, bỏ index trùng

Trạng thái: approved
Lesson/PR: phiếu Hub, theo plan PTL `docs/plans/20261225-db-them-index-raceresult-theo.md`

## Mục tiêu
- Truy vấn 20 kết quả đua mới nhất của một user dùng index, không quét cả bảng `RaceResult`.
- Bỏ 4 index thừa: `GameSession(gameMode, level)`, `GameSession(wpm)`, `User(email)`, `UserAchievement(userId)`.
- Không đổi cột, ràng buộc unique hay code route.

## File thay đổi
- `docs/plans/20261225-index-race-result-bo-index-trung.md`: plan này
- `docs/plans/20261225-db-them-index-raceresult-theo.md`: plan của PTL
- `typing-adventure/packages/db/prisma/schema.prisma`: khai báo index
- `typing-adventure/packages/db/prisma/migrations/20261225130000_race_result_user_index/migration.sql`: bỏ 4 index, thêm 1 index
- `typing-adventure/apps/web/src/app/api/__tests__/db-indexes.int.test.ts`: AC-01 đến AC-06

## Interface chạm tới
Không.

## Kết quả tìm truy vấn dùng wpm (AC-03)
Đã tìm toàn repo các `orderBy`, `where`, SQL thô và mọi lời gọi `gameSession.*`. Không có truy vấn `GameSession` nào lọc hoặc sắp theo `wpm`, nên bỏ `GameSession_wpm_idx`. Các chỗ có đọc `wpm` của `GameSession`:
- `lib/leaderboard-query.ts`: chỉ chọn cột; sắp theo `score`, `createdAt`.
- `lib/recent-sessions-query.ts`, `api/sessions`, `api/users/[id]/sessions`: chỉ chọn cột; sắp theo `createdAt`.
- `lib/admin-stats-query.ts`: `SUM("wpm")`, lọc theo `createdAt`.
- `api/admin/stats`: `_avg.wpm` trên toàn bảng, không lọc, không sắp. Có thể đang quét riêng index wpm nên có thể chậm hơn khi bảng lớn; chấp nhận.
- `api/admin/classrooms/[id]`: `_avg.wpm`, lọc theo `userId`.
- `lib/achievement-evidence.ts`: `orderBy` truyền qua tham số, nhưng chỉ có `accuracy`, `maxCombo`, `cps`, `stars`.

## Cách kiểm
Trong `typing-adventure/`, `DATABASE_URL` trỏ tới schema `wt_*`:
- `pnpm --filter @typing-adventure/db exec prisma migrate deploy`: áp dụng không lỗi.
- `pnpm --filter @typing-adventure/db exec prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code`: mã thoát 0.
- `pnpm --filter @typing-adventure/web test:integration`: xanh; trước migration các test index và EXPLAIN đỏ.
- `pnpm typecheck && pnpm lint && pnpm test`: xanh.

## Lịch sử
- v1 2026-12-25 14:37: bản đầu.
