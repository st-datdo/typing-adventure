# Khung admin gọi cả API thống kê chỉ để kiểm tra quyền, chạy lại mỗi khi session làm mới

## File thay đổi

- `docs/plans/20261225-khung-admin-kiem-quyen-nhe.md`
- `typing-adventure/apps/web/src/lib/admin-access.ts`
- `typing-adventure/apps/web/src/lib/__tests__/admin-access.test.ts`
- `typing-adventure/apps/web/src/lib/__tests__/admin-guard.test.ts`
- `typing-adventure/apps/web/src/app/admin/layout.tsx`
- `typing-adventure/apps/web/e2e/admin-access.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Admin mở /admin/users, /admin/words, /admin/classroom, /admin/heatmap: trang hiện nội dung và không có request nào tới /api/admin/stats. | e2e/admin-access.spec.ts: mock role ADMIN, mở từng trang, chờ sidebar và tiêu đề trang, kiểm log request không có /api/admin/stats. |
| AC-02 | Admin mở /admin/dashboard: mọi request tới /api/admin/stats đều là của trang Dashboard (có tham số days), khung admin không gọi thêm. | e2e: mở /admin/dashboard, chờ số liệu hiện, kiểm log có ít nhất một request stats và tất cả đều có ?days=. Đọc layout.tsx xác nhận không còn nhắc /api/admin/stats. |
| AC-03 | Session được tải lại nhưng vẫn cùng user id: không gọi lại /api/users/me để kiểm quyền và nội dung trang không bị thay bằng màn Loading. | e2e: ở /admin/users, nhập chữ vào ô tìm kiếm, ghi số lần gọi /api/users/me, phát sự kiện visibilitychange, chờ có thêm request /api/auth/session; số lần gọi /api/users/me không tăng và chữ trong ô tìm kiếm còn nguyên. Unit test: resolveAdminView với status 'loading', cùng userId và check 'admin' trả 'admin'; check của userId khác trả 'loading'. |
| AC-04 | Tài khoản USER thấy 'Access denied. Admin only.'; khung admin khi không có session cũng hiện màn này; khách mở thẳng /admin/* vẫn bị middleware chuyển tới /login như hiện nay. | e2e: role USER thấy Access denied, không thấy sidebar; có cookie nhưng mock /api/auth/session trả null cũng thấy Access denied. Chạy lại e2e/auth-guard.spec.ts cho khách. Unit test: không có userId và status 'unauthenticated' trả 'denied'. |
| AC-05 | Khi /api/admin/stats trả 500, admin vẫn vào được trang Users; trang Dashboard hiện 'Failed to load stats.' trong khung admin, không hiện Access denied. | e2e: mock stats trả 500, mở /admin/dashboard thấy sidebar và 'Failed to load stats.', bấm Users trong sidebar thấy trang Users. |
| AC-06 | Khi /api/users/me lỗi 500 hoặc mất mạng, khung hiện 'Could not verify admin access.' kèm nút 'Try again', không hiện Access denied hay nội dung admin; bấm thử lại khi API đã ổn thì vào được trang. | e2e: mock /api/users/me trả 500, kiểm thông báo và không có sidebar, đổi mock sang ADMIN rồi bấm Try again thấy trang. Unit test: checkAdminAccess trả 'error' khi success false và khi promise reject. |
| AC-07 | Quyền ở server không đổi: requireAdmin trả 401 khi chưa đăng nhập, 403 khi role USER hoặc không tìm thấy user, và không lỗi khi role ADMIN. | Vitest admin-guard.test.ts với getSessionUser và prisma được mock; kiểm diff không có thay đổi trong src/app/api/** và admin-guard.ts. |

## Vấn đề

AdminLayout gọi /api/admin/stats rồi chỉ dùng res.success để biết có phải admin (chú thích ghi 'lightweight check'). API này chạy 9 truy vấn song song, trong đó có đếm toàn bảng, trung bình WPM và groupBy trên GameSession. Mọi trang admin (Users, Word Packs, Classroom, Heatmap) đều phải chờ nó mới hiện nội dung. Trên Dashboard, dữ liệu thống kê còn bị tính hai lần. useEffect phụ thuộc vào cả object session; SessionProvider để mặc định nên session được tải lại khi quay về tab, và mỗi lần như vậy có thể chạy lại toàn bộ thống kê. Ngoài ra, một lỗi 500 của truy vấn thống kê cũng hiện thành 'Access denied'. API /api/users/me đã trả sẵn role bằng một truy vấn theo khoá chính.

## Cách làm

1. Viết docs/plans/20261225-khung-admin-kiem-quyen-nhe.md theo _template.md, trạng thái approved, trước khi sửa code. Commit `test:` trước, sau đó mới commit code; commit code không sửa file test.

2. Tạo typing-adventure/apps/web/src/lib/admin-access.ts, chỉ có logic thuần, không React:
- `type AdminCheck = { userId: string; result: 'admin' | 'denied' | 'error' }`.
- `checkAdminAccess(userId, loadProfile = getProfile): Promise<AdminCheck>`, import getProfile từ '@/lib/api/users'. success và data.role === 'ADMIN' → 'admin'; success với role khác → 'denied'; success false, thiếu data hoặc promise reject → 'error'.
- `resolveAdminView({ status, userId, check }): 'loading' | 'admin' | 'denied' | 'error'`. Có userId: check null hoặc check.userId khác userId → 'loading', còn lại trả check.result, kể cả khi status đang là 'loading' (để session làm mới không gỡ trang con). Không có userId: status 'loading' → 'loading', còn lại → 'denied'.

3. Sửa app/admin/layout.tsx:
- Lấy `const userId = session?.user?.id`. Bỏ apiClient và state authorized, dùng state `check: AdminCheck | null` và `attempt` (số lần thử).
- useEffect phụ thuộc `[userId, attempt]`, không phụ thuộc session hay status. Không có userId thì thoát. Có cờ cancelled trong cleanup để phản hồi của user cũ không ghi đè.
- 'loading' giữ màn Loading... hiện có. 'denied' giữ nguyên màn 'Access denied. Admin only.'. 'error' hiện "Could not verify admin access." kèm nút "Try again" (setCheck(null) và tăng attempt) và link về trang chủ; không hiện nội dung admin.
- Giữ nguyên sidebar và chữ tiếng Anh đang ghi cứng của khu admin, không mở rộng sang i18n.

4. Không sửa: SessionProvider (tải lại session khi quay về tab là hành vi cần giữ), dashboard/page.tsx (đã tự gọi stats kèm ?days=), route stats, route users/me, admin-guard. Không thêm API mới. Không thêm chú thích trong code; bỏ chú thích 'lightweight check'.

5. Test. Vitest của web chạy môi trường node, không có DOM, nên logic kiểm bằng unit test và hành vi màn hình k

## Cách kiểm thử

Trong typing-adventure/:
- pnpm typecheck, pnpm lint, pnpm test: không lỗi.
- pnpm --filter @typing-adventure/web exec vitest run admin-access admin-guard: xanh.
- Nạp env của worktree để có PORT (set -a && . ../.wt-env && set +a; không có file này thì tự đặt PORT trống), rồi chạy: AUTH_SECRET=e2e-local-only pnpm --filter @typing-adventure/web test:e2e admin-access auth-guard. Biến AUTH_SECRET phải có trong shell để server và test dùng cùng giá trị; kiểm kết quả không có test bị skip.
- Xem tay nếu có DB: đăng nhập admin, mở tab Network, vào /admin/users, chuyển tab trình duyệt rồi quay lại; chỉ thấy /api/auth/session, không thấy /api/admin/stats hay /api/users/me gọi lại.

## Rủi ro

- Admin bị hạ quyền giữa chừng vẫn thấy khung admin tới khi tải lại trang. Chấp nhận được vì mọi API admin vẫn trả 403 qua requireAdmin.
- E2E phụ thuộc AUTH_SECRET giống nhau giữa test và server, và tên cookie/salt 'authjs.session-token' (HTTP, không có tiền tố __Secure-). Thiếu biến này test bị skip, QC phải kiểm là test đã thật sự chạy.
- Nếu AUTH_URL hoặc NEXTAUTH_URL trong .env là https thì tên cookie đổi; chạy e2e với URL http localhost.
- /api/users/me lấy thêm records và settings, nặng hơn mức tối thiểu một chút nhưng không đáng kể so với 9 truy vấn cũ; không tạo route riêng để giữ thay đổi nhỏ.
