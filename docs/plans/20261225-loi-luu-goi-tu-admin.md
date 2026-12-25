# Plan: Trang gói từ của admin báo lỗi khi lưu và xoá, không mất nội dung đã nhập

Trạng thái: approved
Lesson/PR: phiếu Hub, chi tiết ở `20261225-trang-goi-tu-cua-admin-nuot-lo.md`

## Mục tiêu
- Lưu lỗi thì form vẫn mở, giữ nguyên nội dung, hiện lỗi của API và các từ bị kiểm duyệt từ chối; chỉ lưu thành công mới đóng form.
- Xoá lỗi thì báo trên trang và gói vẫn còn trong bảng.
- Xoá trắng mô tả hoặc nhóm khi sửa thì giá trị trong DB thành null.
- Không làm: đổi luật kiểm duyệt, đổi `POST /api/wordpacks`, dịch trang admin.

## File thay đổi
- `docs/plans/20261225-loi-luu-goi-tu-admin.md`: plan này
- `docs/plans/20261225-trang-goi-tu-cua-admin-nuot-lo.md`: plan chi tiết của PTL
- `typing-adventure/apps/web/src/lib/api/wordpacks.ts`: wrapper cho trang admin
- `typing-adventure/apps/web/src/lib/api/index.ts`: export wrapper
- `typing-adventure/apps/web/src/lib/word-pack-form.ts`: logic form, không có React
- `typing-adventure/apps/web/src/app/api/wordpacks/[id]/route.ts`: PUT nhận null
- `typing-adventure/apps/web/src/app/admin/words/page.tsx`: đọc kết quả API, hiện lỗi
- `typing-adventure/apps/web/src/styles/admin.css`: kiểu khối lỗi
- `typing-adventure/apps/web/src/lib/api/__tests__/wordpacks.test.ts`: AC-06
- `typing-adventure/apps/web/src/lib/__tests__/word-pack-form.test.ts`: AC-01, AC-03, AC-05
- `typing-adventure/apps/web/src/app/api/wordpacks/[id]/__tests__/wordpack-update.test.ts`: AC-05
- `typing-adventure/apps/web/src/app/api/__tests__/wordpacks-moderation.int.test.ts`: AC-05
- `typing-adventure/apps/web/e2e/admin-word-packs.spec.ts`: AC-01 đến AC-05, AC-07

## Interface chạm tới
- `PUT /api/wordpacks/:id`: `description` và `category` nhận thêm `null` (xoá giá trị); không gửi thì giữ nguyên.
- `lib/api/wordpacks.ts`: `listAdminWordPacks`, `createWordPack`, `updateWordPack`, `deleteWordPack`, type `AdminWordPack`, `WordPackInput`.
- `lib/word-pack-form.ts`: `EMPTY_WORD_PACK_FORM`, `splitWords`, `toWordPackInput`, `describeRejectedWords`, `saveWordPackForm`.

## Cách kiểm
Trong `typing-adventure/`: `pnpm typecheck`, `pnpm lint` (0 lỗi), `pnpm test`, `pnpm build`. Có DB của worktree thì chạy `pnpm --filter @typing-adventure/web test:integration`; có trình duyệt và `AUTH_SECRET` thì nạp `../.wt-env` rồi chạy `pnpm --filter @typing-adventure/web test:e2e admin-word-packs`.

## Lịch sử
- v1 2026-12-25 13:03: bản đầu.
