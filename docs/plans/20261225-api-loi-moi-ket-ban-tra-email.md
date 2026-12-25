# API lời mời kết bạn trả email của người nhận cho bất kỳ ai gửi lời mời bằng userId

## File thay đổi

- `docs/plans/20261225-loi-moi-ket-ban-khong-lo-email.md`
- `typing-adventure/apps/web/src/app/api/friends/requests/route.ts`
- `typing-adventure/apps/web/src/app/api/friends/__tests__/friends-email-privacy.test.ts`
- `typing-adventure/apps/web/src/lib/api/friends.ts`
- `typing-adventure/apps/web/src/app/(social)/friends/page.tsx`
- `typing-adventure/apps/web/e2e/friends-email-privacy.spec.ts`
- `typing-adventure/apps/web/src/lib/__tests__/friend-lists.test.ts`
- `typing-adventure/apps/web/e2e/friends-actions.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | GET /api/friends/requests không trả trường `email` hay giá trị email nào ở cả `received` lẫn `sent`; mỗi mục vẫn có friendshipId, type, createdAt và user gồm id, name, avatar. | Vitest friends-email-privacy.test.ts: mock findMany áp dụng `select` lên user mẫu có email, kiểm user đúng ba trường và chuỗi JSON của phản hồi không chứa email mẫu. Thêm lại `email: true` vào một trong hai select thì test phải đỏ. |
| AC-02 | Kiểu `FriendRequest` không còn `email` và toàn bộ project qua typecheck. | Đọc lib/api/friends.ts; chạy `pnpm typecheck` không lỗi. |
| AC-03 | Tab Lời mời của trang Bạn bè hiện tên người kia ở cả lời mời đã nhận và đã gửi; tên null hoặc rỗng thì hiện nhãn `profilePlayer` theo ngôn ngữ đang chọn. | Playwright friends-email-privacy.spec.ts với API giả có lời mời có tên và không tên ở cả hai danh sách; kiểm chữ trong `.friend-name`. |
| AC-04 | Tab Lời mời không hiện email và không để lại dòng phụ rỗng ở lời mời đã nhận; các nút chấp nhận, từ chối, huỷ vẫn còn. | Cùng spec Playwright: API giả cố tình trả thêm email, kiểm nội dung trang không chứa email đó, không có `.friend-meta` rỗng, và các nút hiển thị. |
| AC-05 | POST /api/friends bằng email vẫn tìm đúng người nhận và tạo lời mời; email không tồn tại vẫn trả 404 `User not found`; phản hồi không chứa email. | Vitest friends-email-privacy.test.ts: kiểm findUnique được gọi với email, create nhận đúng initiatorId/receiverId, trường hợp 404 và nội dung phản hồi. |
| AC-06 | GET /api/friends/requests khi chưa đăng nhập vẫn trả 401 và không truy vấn DB. | Vitest: getSessionUser trả null, kiểm status 401 và findMany không được gọi. |

## Vấn đề

GET /api/friends/requests chọn cả `email` của người gửi lẫn người nhận. POST /api/friends nhận `receiverId`, mà bảng xếp hạng công khai trả `userId` của mọi người chơi. Vì vậy một tài khoản bất kỳ có thể gửi lời mời theo userId rồi đọc `sent[].user.email` để lấy email của người lạ, không cần họ đồng ý. Trang Bạn bè cũng in email của người gửi ở mỗi lời mời đã nhận, và dùng email thay cho tên ở lời mời đã gửi khi người kia chưa đặt tên.

## Cách làm

Phạm vi: chỉ bỏ email khỏi dữ liệu và giao diện lời mời kết bạn. Không đổi POST /api/friends, bảng xếp hạng, schema hay i18n (khoá `profilePlayer` đã có).

1. Viết `docs/plans/20261225-loi-moi-ket-ban-khong-lo-email.md` theo `_template.md`, đánh dấu `approved`, liệt kê đủ file bên dưới.
2. Commit `test:` trước:
 - `api/friends/__tests__/friends-email-privacy.test.ts` (môi trường node, theo mẫu `api/leaderboard/__tests__/leaderboard-routes.test.ts`): `vi.mock` `@typing-adventure/db` và `@/lib/auth`. Mock `friendship.findMany` phải tôn trọng `select` của `include.initiator`/`include.receiver` trên một user mẫu có email; nếu trả dữ liệu cố định không có email thì test luôn xanh và vô nghĩa. Test thêm POST bằng email và bằng receiverId.
 - `e2e/friends-email-privacy.spec.ts`: mock `/api/**` trong trình duyệt. `/friends` bị middleware chặn ở server nên phải có cookie phiên thật; dùng lại cách tạo phiên của `e2e/friends-actions.spec.ts` (phiếu chạy trước) nếu đã có, nếu không thì tạo cookie bằng `encode` của `next-auth/jwt` với `AUTH_SECRET`. Không ghi secret vào file. Cho API giả cố tình trả thêm `email` để chứng minh trang không in ra.
3. Commit `fix:`:
 - `requests/route.ts`: bỏ `email: true` ở cả hai `select`, giữ `id`, `name`, `avatar`. Hình dạng còn lại của phản hồi giữ nguyên.
 - `lib/api/friends.ts`: bỏ `email` khỏi `FriendRequest.user`. Giữ tham số `email` của `sendFriendRequest`.
 - `friends/page.tsx`: tên ở cả lời mời đã nhận và đã gửi dùng `r.user.name?.trim() || t(lang, 'profilePlayer')`; xoá dòng `friend-meta` in email ở lời mời đã nhận, không để thẻ rỗng. Giữ dòng `friendsWaiting` ở lời mời đã gửi, avatar và các nút.

Hai phiếu đang chạy cũng sửa `friends/page.tsx` (19609d90 về i18n, 0c847625 về tải lại danh sách): làm trên bản đã có thay đổi của chúng, chỉ sửa đúng các dòng hiện tên/email. Nếu phần danh sách lời mời đã chuyển sang file khác thì cập nhật plan rồi sửa ở đó. Nếu test của chúng có dữ liệu mẫu kiểu `FriendRequest` chứa `email` làm typecheck lỗi

## Cách kiểm thử

Từ `typing-adventure/`: `pnpm --filter @typing-adventure/web exec vitest run friends-email-privacy`, rồi `pnpm test`, `pnpm typecheck`, `pnpm lint`. E2E (nạp `../.wt-env` trước để có PORT, cần AUTH_SECRET): `pnpm --filter @typing-adventure/web test:e2e friends-email-privacy.spec.ts friends-actions.spec.ts`. Kiểm tay: tài khoản A gửi lời mời cho B bằng receiverId, mở tab Network xem GET /api/friends/requests ở cả A và B không có email; sau đó huỷ và gửi lại bằng email, lời mời vẫn tạo được.

## Rủi ro

- Trùng `friends/page.tsx` với hai phiếu đang chạy 19609d90 và 0c847625; cần cả hai vào nhánh chính trước khi làm để tránh xung đột.
- `friend-lists.test.ts` và `friends-actions.spec.ts` do phiếu 0c847625 tạo, chưa có trong bản code hiện tại; chỉ sửa khi dữ liệu mẫu còn `email`, không thì để nguyên.
- Người chưa đặt tên sẽ cùng hiện nhãn "người chơi" nên khó phân biệt nhau; chấp nhận để giữ kín email.
- Gửi lời mời bằng email vẫn cho biết email đó có tài khoản hay không (404); đây là hành vi cũ, ngoài phạm vi phiếu.
