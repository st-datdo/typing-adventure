# Plan: Phiên gần đây theo từng học sinh trong chi tiết lớp học

Trạng thái: approved
Lesson/PR: Hub, plan gốc của PTL: `docs/plans/20261224-chi-tiet-lop-hoc-lay-phien-gan.md`

## Mục tiêu

- Mỗi học sinh nhận đủ tối đa 10 phiên mới nhất của chính mình, không phụ thuộc số ván của bạn cùng lớp.
- Dữ liệu biểu đồ lấy bằng một truy vấn, tối đa số học sinh × 10 dòng.
- Không làm: đổi schema, đổi `classStats`, `topMistakes`, DELETE hay `page.tsx`.

## File thay đổi

- `docs/plans/20261224-phien-gan-day-theo-hoc-sinh.md`: plan này
- `typing-adventure/apps/web/src/lib/recent-sessions-query.ts`: truy vấn LATERAL lấy phiên theo từng học sinh
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/route.ts`: gọi truy vấn mới
- `typing-adventure/apps/web/src/app/api/__tests__/classroom-recent-sessions.int.test.ts`: integration test
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/__tests__/classroom-detail.test.ts`: unit test

## Interface chạm tới

- `RECENT_SESSIONS_PER_STUDENT = 10`
- `findRecentSessionsByUser(userIds, perUser?)`
- `GET /api/admin/classrooms/[id]`: `recentSessions` còn tối đa 10 phần tử thay vì 20, hình dạng giữ nguyên.

## Cách kiểm

- `pnpm typecheck`, `pnpm lint`, `pnpm test`: không lỗi.
- `pnpm --filter @typing-adventure/web test:integration` với DATABASE_URL có `schema=wt_<slug>` đã migrate: xanh.

## Lịch sử

- v1 2026-12-24 23:50: bản đầu.
