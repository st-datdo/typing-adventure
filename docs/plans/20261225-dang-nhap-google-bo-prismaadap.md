# Đăng nhập Google: bỏ PrismaAdapter vì schema không có bảng Account, nút đăng nhập sẽ luôn lỗi

## File thay đổi

- `docs/plans/20261225-dang-nhap-google-bo-adapter.md`
- `typing-adventure/apps/web/src/lib/auth.ts`
- `typing-adventure/apps/web/src/lib/google-account.ts`
- `typing-adventure/apps/web/src/lib/google-error.ts`
- `typing-adventure/apps/web/src/lib/__tests__/google-sign-in.test.ts`
- `typing-adventure/apps/web/src/lib/__tests__/google-account.test.ts`
- `typing-adventure/apps/web/src/lib/__tests__/google-error.test.ts`
- `typing-adventure/apps/web/src/lib/__tests__/auth-authorized.test.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/google-account.int.test.ts`
- `typing-adventure/apps/web/src/app/(auth)/login/page.tsx`
- `typing-adventure/apps/web/e2e/google-login-error.spec.ts`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/package.json`
- `typing-adventure/pnpm-lock.yaml`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Có test tái hiện lỗi đăng nhập Google với cấu hình cũ: đỏ vì prisma.account không tồn tại trước khi sửa, xanh sau khi sửa. | Xem commit test: đứng trước commit sửa và output đỏ được ghi lại; chạy `pnpm --filter @typing-adventure/web exec vitest run google-sign-in` trên code mới thấy xanh. |
| AC-02 | Lần đầu đăng nhập Google tạo đúng một User (provider='google', có providerAccountId) và một UserRecord; lần sau dùng lại User đó, không ghi đè tên và avatar. Hai lượt đầu chạy đồng thời vẫn chỉ có một User. | google-account.int.test.ts gọi resolveGoogleUser tuần tự hai lần và song song bằng Promise.all trên DB thật, đếm User và UserRecord; google-account.test.ts kiểm nhánh P2002 bằng db giả. |
| AC-03 | Sau đăng nhập Google, session.user.id là id của User trong DB, khác id Google và khác user.id tạm mà Auth.js truyền vào; parentId là null. | google-sign-in.test.ts chạy signIn, jwt, session với ba id khác nhau và so session.user.id với id trong DB giả; gọi jwt lần sau không có account thì id giữ nguyên và không truy vấn DB. |
| AC-04 | Tài khoản Google mới có email_verified khác true hoặc thiếu email bị từ chối, không tạo User, và được đưa về /login?error=GoogleEmailUnverified. | google-account.test.ts và google-sign-in.test.ts với email_verified false, undefined và thiếu email: callback signIn trả đúng URL, create không được gọi. |
| AC-05 | Email Google trùng email của User đã có (kể cả khác hoa thường) thì bị từ chối, không tự liên kết, User cũ không đổi, đưa về /login?error=GoogleEmailTaken. Email chỉ giống theo ký tự đại diện _ không bị coi là trùng. | google-account.int.test.ts tạo User có passwordHash với email chữ hoa rồi gọi resolveGoogleUser, so bản ghi trước và sau; thêm ca a_b@int.test với aXb@int.test. |
| AC-06 | Trang /login hiện thông báo dễ hiểu theo ngôn ngữ đang chọn cho các mã lỗi Google; mã lạ trên URL không được in ra trang. | google-error.test.ts kiểm ánh xạ mã và khoá có ở cả vi, en; google-login-error.spec.ts mở /login?error=GoogleEmailTaken thấy thông báo và mở với mã lạ thì không thấy .auth-error. |
| AC-07 | @auth/prisma-adapter không còn trong package.json, importer apps/web của pnpm-lock.yaml và mã nguồn apps/web; đăng nhập email và mã PIN của bé vẫn qua các test hiện có. | Tìm chuỗi @auth/prisma-adapter trong typing-adventure (trừ node_modules) không có kết quả; `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm typecheck` đều qua, gồm child-auth, auth-authorized, credentials-limit và credentials-rc. |

## Vấn đề

auth.ts gắn PrismaAdapter nhưng phiên dùng JWT, còn schema.prisma không có model Account và User không có các cột image, emailVerified mà adapter chuẩn cần. Đăng nhập Google phải tìm tài khoản qua prisma.account, vốn không tồn tại, nên suy ra sẽ lỗi (mới đọc mã, chưa chạy thử). Trang login vẫn hiện nút Google. Đăng nhập email và mã PIN của bé dùng Credentials nên không cần adapter. Phụ thuộc @auth/prisma-adapter vì vậy vừa thừa vừa làm hỏng Google.

## Cách làm

Đã đọc code: auth.ts gắn PrismaAdapter với session JWT, schema không có model Account nên prisma.account là undefined. User đã có sẵn cột provider và providerAccountId, vì vậy KHÔNG sửa schema, KHÔNG thêm migration.

Luật tài khoản (ghi rõ trong plan):
- Nhận diện tài khoản Google bằng cặp provider='google' + providerAccountId (account.providerAccountId), không bằng email.
- Đã có User khớp cặp này: dùng lại, không ghi đè tên, avatar, email.
- Chưa có, và profile.email_verified !== true hoặc thiếu email: từ chối, không ghi DB.
- Chưa có, và email đã thuộc một User khác (có mật khẩu hay không): từ chối, KHÔNG tự liên kết, báo người dùng đăng nhập bằng email và mật khẩu. Lý do: đăng ký bằng mật khẩu không xác minh email, nếu tự liên kết thì kẻ đăng ký trước bằng email của nạn nhân sẽ vào chung được tài khoản.
- Còn lại: tạo User kèm UserRecord trong một lệnh create lồng nhau.

Các bước:
1. Viết docs/plans/20261225-dang-nhap-google-bo-adapter.md theo _template.md, trạng thái approved.
2. Commit `test:` trước. Test google-sign-in.test.ts mock next-auth để bắt config (mẫu ở auth-authorized.test.ts), nhưng không mock @auth/prisma-adapter. Helper mô phỏng thứ tự của Auth.js: nếu config.adapter có thì gọi adapter.getUserByAccount({provider, providerAccountId}), rồi callbacks.signIn, callbacks.jwt, callbacks.session. Prisma giả chỉ có user, userRecord, không có account. Với code cũ test phải đỏ vì TypeError ở prisma.account; chép output đỏ vào plan hoặc mô tả commit. Test không import tên @auth/prisma-adapter để còn chạy sau khi gỡ gói. Cũng trong commit này, xoá dòng vi.mock('@auth/prisma-adapter') ở auth-authorized.test.ts.
3. Tạo apps/web/src/lib/google-account.ts, nhận db làm tham số mặc định prisma như child-auth.ts:
 - resolveGoogleUser({ providerAccountId, email, emailVerified, name }, db) trả { ok: true, user } hoặc { ok: false, code: 'GoogleEmailUnverified' | 'GoogleEmailTaken' }.
 - Chuẩn hoá email bằng trim + toLowerCase trước khi lưu. Kiểm trùng không phân biệt h

## Cách kiểm thử

Trong typing-adventure: `pnpm install --frozen-lockfile`, `pnpm --filter @typing-adventure/db db:generate`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`. Với DB cục bộ theo schema wt_*: `pnpm --filter @typing-adventure/web test:integration`. Chạy `pnpm --filter @typing-adventure/web test:e2e google-login-error`. Kiểm tay khi có GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET thật: đăng nhập Google hai lần, xem /api/auth/session có id trùng User trong DB; thử một email đã đăng ký bằng mật khẩu và thấy thông báo trên /login. Không có khoá thật thì ghi rõ trong báo cáo là luồng OAuth với Google chưa được chạy thử.

## Rủi ro

- Chạm auth.ts, package.json và pnpm-lock.yaml nên cần người xem trước khi mở PR; phiếu yêu cầu đúng việc này nên không tránh được.
- Test chỉ mô phỏng thứ tự callback của Auth.js, chưa chứng minh luồng OAuth thật với Google; cần kiểm tay bằng khoá thật.
- DB không có unique trên (provider, providerAccountId). Chống tạo trùng dựa vào unique của email; trường hợp hiếm là cùng tài khoản Google đổi email đúng lúc hai lượt đăng nhập đầu chạy song song. Thêm ràng buộc cần migration, để phiếu khác. Tìm theo cặp này cũng chưa có index, chấp nhận được với quy mô hiện tại.
- Người đã có tài khoản mật khẩu không dùng được nút Google cho cùng email; đây là chủ ý vì email đăng ký chưa được xác minh. Liên kết tài khoản là tính năng riêng.
- Khi bị từ chối, redirect về /login làm mất callbackUrl của link mời lớp.
- Môi trường để trống GOOGLE_CLIENT_ID vẫn hiện nút Google và vẫn lỗi; ngoài phạm vi phiếu.
- vi.ts và en.ts đang được nhiều phiếu khác sửa: chỉ thêm khoá mới, không sắp xếp lại.
