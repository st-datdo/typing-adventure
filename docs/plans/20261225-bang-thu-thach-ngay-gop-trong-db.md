# Plan: Bảng xếp hạng thử thách ngày, cộng điểm và xếp hạng trong DB

Trạng thái: approved
Lesson/PR: phiếu "Bảng xếp hạng thử thách ngày: cộng điểm và xếp hạng trong DB thay vì tải mọi kết quả về Node"

## Mục tiêu
- `GET /api/daily-challenge/leaderboard` gộp điểm, lọc người ẩn và đánh hạng ngay trong Postgres, chỉ nhận về tối đa `limit + 1` dòng.
- Giữ nguyên dạng phản hồi, luật xếp hạng, luật ẩn, quyền truy cập và rate limit.
- Không làm: đổi `schema.prisma`, thêm migration hay sửa giao diện.

## File thay đổi
- `docs/plans/20261225-bang-xep-hang-thu-thach-ngay-c.md`: plan của PTL, có bảng Requirements AC-01..AC-06
- `docs/plans/20261225-bang-thu-thach-ngay-gop-trong-db.md`: plan này
- `typing-adventure/apps/web/src/lib/daily-leaderboard-query.ts`: câu SQL gộp và đánh hạng
- `typing-adventure/apps/web/src/app/api/daily-challenge/leaderboard/route.ts`: gọi hàm mới, bỏ `findMany` và phần gộp, sắp xếp
- `typing-adventure/apps/web/src/app/api/daily-challenge/leaderboard/__tests__/daily-leaderboard.test.ts`: unit test của route, mock hàm truy vấn
- `typing-adventure/apps/web/src/app/api/__tests__/daily-leaderboard-query.int.test.ts`: integration test cho luật xếp hạng (DC-06, DC-07)

## Interface chạm tới
- Hàm mới `findDailyRanking({ dayKeys, ageGroup?, userIds?, viewerId, limit }): Promise<DailyRankingRow[]>`.
- Route HTTP không đổi hợp đồng.

## Cách kiểm
Từ `typing-adventure/`, DB có schema `wt_*` đã migrate:
- `pnpm --filter @typing-adventure/web test:integration`: mọi file pass
- `pnpm typecheck`, `pnpm lint` (0 lỗi), `pnpm test`, `pnpm build`

## Lịch sử
- v1 2026-12-25 00:59: bản đầu.
