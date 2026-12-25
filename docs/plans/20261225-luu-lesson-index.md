# Plan: Lưu ván bài học kèm lessonIndex

Trạng thái: approved
Lesson/PR: phiếu Hub "Lưu ván bài học không gửi lessonIndex, server không biết bé vừa luyện bài nào"; plan gốc của PTL: `docs/plans/20261225-luu-van-bai-hoc-khong-gui-less.md`

## Mục tiêu
- Ván chế độ lesson gửi đúng `lessonIndex` (kể cả bài đầu, bằng 0); các chế độ khác không gửi khoá này.
- API từ chối `lessonIndex` nằm ngoài mảng `LESSONS`, vẫn nhận ván không có trường này.
- Không làm: khôi phục ván cũ, màn xem tiến độ theo bài, đổi `schema.prisma`.

## File thay đổi
- `docs/plans/20261225-luu-lesson-index.md`: plan này
- `docs/plans/20261225-luu-van-bai-hoc-khong-gui-less.md`: plan gốc của PTL
- `typing-adventure/apps/web/src/lib/session-payload.ts`: hàm thuần dựng dữ liệu lưu ván
- `typing-adventure/apps/web/src/lib/__tests__/session-payload.test.ts`: AC-02, AC-03, AC-04
- `typing-adventure/apps/web/src/lib/api/sessions.ts`: export `SaveSessionData`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: effect lưu ván dùng hàm chung
- `typing-adventure/apps/web/src/app/api/sessions/route.ts`: chặn khoảng `lessonIndex`
- `typing-adventure/apps/web/src/app/api/sessions/__tests__/sessions-lesson-index.test.ts`: AC-05, AC-06
- `typing-adventure/apps/web/src/app/api/sessions/__tests__/sessions-practice.test.ts`: phép kiểm mã nguồn `GameEngine.tsx` đang đòi đối tượng viết thẳng trong `saveSession({ ... })`
- `typing-adventure/apps/web/e2e/lesson-index-save.spec.ts`: AC-01

## Interface chạm tới
- `buildSessionPayload(gameState, result): SaveSessionData`
- `POST /api/sessions`: `lessonIndex` là số nguyên từ 0 tới `LESSONS.length - 1`, tuỳ chọn; sai thì 400

## Cách kiểm
Từ `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run session-payload sessions-` → pass
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build` → 0 lỗi
- `pnpm --filter @typing-adventure/web test:e2e lesson-index-save achievements-sync` → pass (cần máy mở được trình duyệt)

## Lịch sử
- v1 2026-12-25 16:14: bản đầu; thêm `sessions-practice.test.ts` so với plan gốc vì test này khớp chuỗi mã nguồn cũ.
