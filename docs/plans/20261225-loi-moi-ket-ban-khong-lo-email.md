# Plan: Lời mời kết bạn không để lộ email

Trạng thái: approved
Lesson/PR: phiếu Hub, chi tiết ở `20261225-api-loi-moi-ket-ban-tra-email.md`

## Mục tiêu
- `GET /api/friends/requests` không trả email của người gửi lẫn người nhận.
- Tab Lời mời hiện tên; chưa đặt tên thì hiện nhãn `profilePlayer`, không hiện email.
- Không làm: đổi `POST /api/friends`, bảng xếp hạng, schema, i18n.

## File thay đổi
- `docs/plans/20261225-loi-moi-ket-ban-khong-lo-email.md`: plan này
- `docs/plans/20261225-api-loi-moi-ket-ban-tra-email.md`: plan của PTL
- `typing-adventure/apps/web/src/app/api/friends/requests/route.ts`: bỏ `email` ở hai `select`
- `typing-adventure/apps/web/src/app/api/friends/__tests__/friends-email-privacy.test.ts`: AC-01, AC-05, AC-06
- `typing-adventure/apps/web/src/lib/api/friends.ts`: bỏ `email` khỏi `FriendRequest`
- `typing-adventure/apps/web/src/app/(social)/friends/page.tsx`: tên dự phòng, xoá dòng email
- `typing-adventure/apps/web/e2e/friends-email-privacy.spec.ts`: AC-03, AC-04
- `typing-adventure/apps/web/src/lib/__tests__/friend-lists.test.ts`: bỏ `email` khỏi dữ liệu mẫu
- `typing-adventure/apps/web/e2e/friends-actions.spec.ts`: bỏ `email` khỏi dữ liệu mẫu

## Interface chạm tới
- `GET /api/friends/requests`: `user` chỉ còn `id`, `name`, `avatar`.
- `FriendRequest.user`: bỏ `email`.

## Cách kiểm
- Trong `typing-adventure`: `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build` đều đạt.
- `pnpm --filter @typing-adventure/web test:e2e friends-email-privacy.spec.ts friends-actions.spec.ts` (cần `PORT`, `AUTH_SECRET`).

## Lịch sử
- v1 2026-12-25 14:11: bản đầu.
