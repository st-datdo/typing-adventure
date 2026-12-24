# Plan: Bản đồ phím sai của admin, cộng lỗi trong DB

Trạng thái: approved
Lesson/PR: phiếu "Bản đồ phím sai của admin: cộng lỗi trong DB thay vì tải tới 10.000 JSON về Node"

## Mục tiêu
- `GET /api/analytics/mistake-heatmap` cộng lỗi theo phím ngay trong Postgres, tính đủ mọi phiên trong kỳ, không còn cắt ở 10.000 phiên.
- Giữ nguyên dạng phản hồi, quyền admin và khoảng thời gian của từng kỳ.
- Không làm: sửa `heatmap/page.tsx`, `lib/mistake-map.ts`, `schema.prisma` hay thêm migration (index `createdAt` thuộc phiếu khác).

## File thay đổi
- `docs/plans/20261224-ban-do-phim-sai-cua-admin-cong.md`: plan của PTL, có bảng Requirements AC-01..AC-07
- `docs/plans/20261224-ban-do-phim-sai-gop-trong-db.md`: plan này
- `typing-adventure/apps/web/src/lib/mistake-heatmap-query.ts`: câu SQL gộp theo phím
- `typing-adventure/apps/web/src/app/api/analytics/mistake-heatmap/route.ts`: gọi hàm mới, bỏ `findMany` và vòng cộng
- `typing-adventure/apps/web/src/app/api/__tests__/mistake-heatmap.int.test.ts`: integration test

## Interface chạm tới
- Hàm mới `sumMistakesByKey(since: Date): Promise<Record<string, number>>`.
- Route HTTP không đổi hợp đồng.

## Cách kiểm
Từ `typing-adventure/`, DB có schema `wt_*` đã migrate:
- `pnpm --filter @typing-adventure/web test:integration`: mọi file pass
- `pnpm typecheck`, `pnpm lint` (0 lỗi), `pnpm test`, `pnpm build`

## Lịch sử
- v1 2026-12-25 00:00: bản đầu.
