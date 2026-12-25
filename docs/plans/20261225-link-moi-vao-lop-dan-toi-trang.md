# Link mời vào lớp dẫn tới trang /join không tồn tại

## File thay đổi

- `docs/plans/20261225-link-moi-vao-lop.md`
- `typing-adventure/apps/web/src/app/api/classrooms/join/[code]/route.ts`
- `typing-adventure/apps/web/src/app/api/classrooms/join/[code]/__tests__/classroom-join-route.test.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/classroom-join.int.test.ts`
- `typing-adventure/apps/web/src/lib/api/classroom-join.ts`
- `typing-adventure/apps/web/src/lib/api/index.ts`
- `typing-adventure/apps/web/src/lib/callback-path.ts`
- `typing-adventure/apps/web/src/lib/__tests__/callback-path.test.ts`
- `typing-adventure/apps/web/src/lib/student-label.ts`
- `typing-adventure/apps/web/src/lib/__tests__/student-label.test.ts`
- `typing-adventure/apps/web/src/app/join/[code]/page.tsx`
- `typing-adventure/apps/web/src/components/classroom/JoinClassroom.tsx`
- `typing-adventure/apps/web/src/components/classroom/__tests__/JoinClassroom.test.tsx`
- `typing-adventure/apps/web/src/middleware.ts`
- `typing-adventure/apps/web/src/app/(auth)/login/page.tsx`
- `typing-adventure/apps/web/src/app/(auth)/register/page.tsx`
- `typing-adventure/apps/web/src/app/admin/classroom/[id]/page.tsx`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/e2e/classroom-join.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Đã đăng nhập, mở /join/{mã hợp lệ} thấy tên lớp và nút xác nhận. Phụ huynh có hồ sơ con thấy mình và các con, chưa ai được chọn sẵn và nút xác nhận bị khoá đến khi chọn. Phiên hồ sơ con chỉ thấy chính mình. | JoinClassroom.test.tsx render JoinClassroomCard với một và nhiều hồ sơ, ở cả vi và en; classroom-join-route.test.ts kiểm danh sách profiles của GET cho phiên phụ huynh và phiên hồ sơ con. |
| AC-02 | Xác nhận xong có đúng một ClassroomMember và học sinh xuất hiện trong dữ liệu chi tiết lớp. Gửi lại, kể cả hai yêu cầu đồng thời, vẫn thành công, vẫn một bản ghi và báo alreadyMember. | classroom-join.int.test.ts gọi POST một lần, gọi lại, gọi song song bằng Promise.all, đếm ClassroomMember rồi gọi GET /api/admin/classrooms/[id] để thấy học sinh. |
| AC-03 | Hồ sơ con không có email vào lớp được, bằng phiên của chính bé hoặc do phụ huynh chọn. Trang chi tiết lớp không lỗi ở tab Students và Statistics khi email trống, kể cả khi tên cũng trống. | classroom-join.int.test.ts tạo user có parentId và email null rồi POST theo hai cách; student-label.test.ts kiểm đủ tên, chỉ email, cả hai null; e2e hoặc mở tay trang chi tiết lớp và chuyển cả hai tab. |
| AC-04 | Khách mở /join/{mã} được chuyển tới /login có callbackUrl; đăng nhập, hoặc chuyển sang đăng ký rồi tạo tài khoản, thì quay lại đúng /join/{mã}. Đăng nhập không có callbackUrl vẫn về trang chủ. | e2e/classroom-join.spec.ts kiểm chuyển hướng của khách và cả luồng login lẫn register quay lại link mời. |
| AC-05 | callbackUrl độc hại không đưa người dùng ra ngoài trang: https://evil.com/x chỉ còn đường dẫn /x trong app; //evil.com, https://a.com//evil.com, /\evil.com và javascript:alert(1) không bao giờ cho kết quả trỏ sang host khác. | callback-path.test.ts chạy bảng giá trị trên, thêm null, chuỗi rỗng và URL tuyệt đối hợp lệ; mọi kết quả bắt đầu bằng đúng một dấu / và khi ghép với origin của app vẫn giữ origin đó. |
| AC-06 | API từ chối đúng: chưa đăng nhập 401; mã sai định dạng 400 và mã không tồn tại 404, cùng lỗi invite_not_found; body sai 400; userId không phải mình hoặc con mình 403 và không ghi DB; vượt giới hạn tần suất 429 có Retry-After. Phản hồi GET không chứa email hay danh sách thành viên. | classroom-join-route.test.ts mock session và prisma cho từng trường hợp, gồm hồ sơ con gửi id của anh chị em và phụ huynh gửi id con nhà khác. |
| AC-07 | Trang join hiện thông báo dễ hiểu cho mã sai, quá nhiều lần thử và lỗi mạng, không in mã lỗi thô; mọi chữ mới có đủ vi và en; client chỉ gọi API qua lib/api. | JoinClassroom.test.tsx render từng trạng thái lỗi bằng hai ngôn ngữ và kiểm không có chuỗi invite_not_found; pnpm typecheck; đọc code xác nhận không gọi fetch trực tiếp trong trang và component join. |

## Vấn đề

Trang chi tiết lớp hiện và cho sao chép link /join/{inviteCode}, nhưng apps/web/src/app không có trang join và cũng không có API nào cho học sinh vào lớp bằng mã. Cột inviteCode trong DB chỉ phục vụ việc hiển thị link hỏng này. Cách duy nhất để thêm học sinh là giáo viên nhập email, trong khi User.email có thể trống (hồ sơ con dùng PIN), nên các bé đó không thể được thêm vào lớp.

## Cách làm

Viết docs/plans/20261225-link-moi-vao-lop.md theo _template.md, trạng thái approved, rồi mới sửa code. Commit `test:` trước `feat:`; commit `feat:` không sửa file test. Không thêm comment vào code, không thêm dependency, không đổi schema.

1. API `src/app/api/classrooms/join/[code]/route.ts`
- Cả GET và POST: gọi `getSessionUser()`, null thì `unauthorized()`. Sau đó qua một `createRateLimiter` cấp module dùng chung cho hai method (30 lần / 10 phút, key là id người đăng nhập); vượt thì `tooManyRequests(retryAfterMs)`.
- `code` validate bằng Zod `safeParse`: chuỗi khớp `/^[A-Za-z0-9_-]{1,64}$/`, message `invite_not_found`; sai định dạng trả 400, không có lớp trả `err('invite_not_found', 404)`.
- GET trả `ok({ name, profiles: [{ id, name, avatar, joined }] })`. `profiles` gồm chính người đăng nhập; nếu là tài khoản phụ huynh (session.parentId null) thì thêm các user có `parentId` bằng id của họ. Phiên hồ sơ con chỉ thấy chính mình. Không trả email, id lớp, giáo viên hay danh sách thành viên.
- POST body `{ userId }` validate bằng Zod, JSON hỏng trả 400. Chỉ cho phép userId là chính mình, hoặc hồ sơ con có `parentId === sessionUser.id` khi session không phải hồ sơ con; còn lại trả `err('profile_not_allowed', 403)`. Tra user trong DB, không tin dữ liệu client.
- Ghi bằng `classroomMember.createMany({ data: [...], skipDuplicates: true })` để hai lần bấm đồng thời không lỗi, trả `ok({ joined: true, alreadyMember: count === 0 })`.
- Bọc Prisma trong try/catch, lỗi trả thông điệp chung với 500.

2. Client `src/lib/api/classroom-join.ts`: `getClassroomInvite(code)` và `joinClassroom(code, userId)` qua `apiClient`, dùng `encodeURIComponent`; export ở `lib/api/index.ts`. Không đặt trong classrooms.ts vì phiếu khác đang tạo file đó.

3. Giao diện: `src/app/join/[code]/page.tsx` lấy code bằng `use(params)` và render `components/classroom/JoinClassroom.tsx`. File này export container và phần hiển thị thuần `JoinClassroomCard` (nhận lang, state và callback qua props) để test bằng `

## Cách kiểm thử

Trong typing-adventure/: chạy `pnpm --filter @typing-adventure/db db:generate`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` (bắt lỗi thiếu Suspense quanh useSearchParams). Có DB của worktree thì chạy `pnpm --filter @typing-adventure/web test:integration` và `pnpm --filter @typing-adventure/web test:e2e classroom-join.spec.ts auth-guard.spec.ts` sau khi nạp ../.wt-env.
Kiểm tay: admin tạo lớp và sao chép link; mở link ở cửa sổ ẩn danh, đăng nhập bằng tài khoản phụ huynh có hồ sơ con, chọn bé và xác nhận; quay lại trang chi tiết lớp thấy bé, không có dòng email, tab Statistics không lỗi. Mở /join/khong-ton-tai để xem thông báo mã sai.

## Rủi ro

- callbackUrl có thể thành lỗ chuyển hướng ra ngoài nếu dùng trực tiếp; mọi chỗ phải đi qua safeCallbackPath.
- POST nhận userId nên phải kiểm quan hệ cha con phía server, nếu không người lạ có thể thêm trẻ khác vào lớp.
- Ai có link và tài khoản đều vào được lớp; giáo viên gỡ được từng người, còn thu hồi mã nằm ngoài phiếu này.
- Giới hạn tần suất lưu trong bộ nhớ nên chỉ đúng với một instance và mất khi restart, giống các limiter hiện có.
- useSearchParams thiếu Suspense làm hỏng next build dù typecheck vẫn qua.
- Trang chi tiết lớp, vi.ts, en.ts và lib/api/index.ts đang được nhiều phiếu sửa; cần rebase và giữ thay đổi của họ.

## Lịch sử

- 25/12/2026: chấp nhận thêm `typing-adventure/apps/web/src/app/(auth)/__tests__/auth-callback.test.tsx`
