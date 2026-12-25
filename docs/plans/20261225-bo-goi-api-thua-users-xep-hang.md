# Plan: Bỏ lượt gọi API thừa và chặn phản hồi cũ ở trang Users, Bảng xếp hạng

Trạng thái: approved
Lesson/PR: phiếu Hub `20261225-trang-users-va-bang-xep-hang-b`

## Mục tiêu
- Mỗi thao tác tìm kiếm, đổi bộ lọc hay chuyển trang chỉ gửi một request, đúng trang và đúng bộ lọc.
- Phản hồi của request đã bị thay thế không bao giờ đổi giao diện.
- Không sửa API phía server và không sửa `lib/api/client.ts`.

## File thay đổi
- `docs/plans/20261225-bo-goi-api-thua-users-xep-hang.md`
- `docs/plans/20261225-trang-users-va-bang-xep-hang-b.md`
- `typing-adventure/apps/web/src/lib/latest-request.ts`
- `typing-adventure/apps/web/src/lib/__tests__/latest-request.test.ts`
- `typing-adventure/apps/web/src/lib/api/leaderboard.ts`
- `typing-adventure/apps/web/src/lib/api/__tests__/leaderboard.test.ts`
- `typing-adventure/apps/web/src/app/admin/users/page.tsx`
- `typing-adventure/apps/web/src/app/(social)/leaderboard/page.tsx`
- `typing-adventure/apps/web/e2e/list-requests.spec.ts`

## Interface chạm tới
- `startRequest(load, onResult)` trong `lib/latest-request.ts`: trả về hàm hủy, dùng làm cleanup của `useEffect`.
- `getLeaderboard(params, options?)` và `getFriendsLeaderboard(params, options?)`: thêm `options.signal`, URL giữ nguyên.
- Users: `query = { search, page }` là thứ đã áp dụng, tách khỏi chữ trong ô nhập; debounce 300 ms, Enter và nút Search áp dụng ngay.
- Bảng xếp hạng: gộp `tab`, `mode`, `level`, `period`, `page` vào một `query`; đổi bộ lọc đặt luôn `page: 1`, chọn lại giá trị đang chọn thì không làm gì.

## Cách kiểm
Chạy từ `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run latest-request leaderboard`: xanh.
- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`: không có lỗi.
- Có `PORT` và `AUTH_SECRET` trong biến môi trường của tiến trình Playwright (server con nhận cùng giá trị; spec không tự đọc `.env`): `pnpm --filter @typing-adventure/web test:e2e list-requests.spec.ts`: xanh.

## Lịch sử
- v1 2026-12-25: bản đầu. Bản plan của Hub bị cắt giữa bước 3; phần bảng xếp hạng làm theo AC-03, AC-04, AC-05.
