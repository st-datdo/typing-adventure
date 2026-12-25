# Plan: Trang Bạn bè không tải lại toàn trang sau mỗi thao tác

Trạng thái: approved
Lesson/PR: phiếu Hub, chi tiết ở `20261225-trang-ban-be-moi-thao-tac-tai.md`

## Mục tiêu
- Màn chờ chỉ hiện ở lần tải đầu; chấp nhận, từ chối, huỷ, xoá, gửi lời mời cập nhật tại chỗ.
- Mỗi thao tác chỉ tải lại danh sách thật sự đổi: chấp nhận tải lại bạn bè, gửi lời mời tải lại lời mời, còn lại không tải gì.
- Phản hồi GET về muộn không làm mục đã xử lý hiện lại.
- Không làm: đổi API, thêm khoá i18n, thêm dependency, đồng bộ thời gian thực.

## File thay đổi
- `docs/plans/20261225-ban-be-khong-tai-lai-toan-trang.md`: plan này
- `docs/plans/20261225-trang-ban-be-moi-thao-tac-tai.md`: plan của PTL
- `typing-adventure/apps/web/src/lib/friend-lists.ts`: hàm lọc danh sách
- `typing-adventure/apps/web/src/lib/__tests__/friend-lists.test.ts`: AC-06
- `typing-adventure/apps/web/src/app/(social)/friends/page.tsx`: luồng dữ liệu
- `typing-adventure/apps/web/e2e/friends-actions.spec.ts`: AC-01 đến AC-07

## Interface chạm tới
- `RequestLists`, `withoutFriends(friends, goneIds)`, `withoutRequests(lists, goneIds)`.

## Cách kiểm
- Trong `typing-adventure`: `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build` đều đạt.
- `pnpm --filter @typing-adventure/web test:e2e friends-actions` (cần `PORT`, `AUTH_SECRET`).

## Lịch sử
- v1 2026-12-25 13:22: bản đầu.
