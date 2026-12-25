# Plan: Đăng nhập Google không cần PrismaAdapter

Trạng thái: approved
Lesson/PR: phiếu Hub, plan của PTL ở `20261225-dang-nhap-google-bo-prismaadap.md`

## Mục tiêu
- Nút đăng nhập Google dùng được với schema hiện có (cột `User.provider`, `User.providerAccountId`), phiên vẫn là JWT.
- Người bị từ chối thấy lý do trên `/login` theo ngôn ngữ đang chọn.
- Không làm: đổi schema hay thêm migration, liên kết tài khoản Google với tài khoản mật khẩu, giữ `callbackUrl` khi bị từ chối, ẩn nút khi thiếu `GOOGLE_CLIENT_ID`.

## Luật tài khoản
- Nhận diện bằng cặp `provider='google'` + `providerAccountId`, không bằng email.
- Đã có User khớp cặp này: dùng lại, không ghi đè tên, avatar, email.
- Chưa có, `email_verified` khác `true` hoặc thiếu email: từ chối với `GoogleEmailUnverified`, không ghi DB.
- Chưa có, email đã thuộc User khác (so không phân biệt hoa thường): từ chối với `GoogleEmailTaken`, không tự liên kết. Đăng ký bằng mật khẩu không xác minh email, nên tự liên kết sẽ cho kẻ đăng ký trước bằng email của nạn nhân vào chung tài khoản.
- Còn lại: tạo User kèm UserRecord trong một lệnh `create` lồng nhau. Gặp P2002 thì tìm lại theo cặp trên: có thì dùng, không có thì là `GoogleEmailTaken`.

## File thay đổi
- `docs/plans/20261225-dang-nhap-google-bo-prismaadap.md`: plan gốc của PTL
- `docs/plans/20261225-dang-nhap-google-bo-adapter.md`: plan này
- `typing-adventure/apps/web/src/lib/auth.ts`: bỏ adapter và `events.createUser`, thêm callback `signIn`, `jwt` lấy id từ DB
- `typing-adventure/apps/web/src/lib/google-account.ts`: luật tài khoản
- `typing-adventure/apps/web/src/lib/google-error.ts`: ánh xạ mã lỗi sang khoá i18n
- `typing-adventure/apps/web/src/lib/__tests__/google-sign-in.test.ts`: tái hiện lỗi, chạy các callback
- `typing-adventure/apps/web/src/lib/__tests__/google-account.test.ts`: luật tài khoản với db giả
- `typing-adventure/apps/web/src/lib/__tests__/google-error.test.ts`: ánh xạ mã và HTML của trang `/login`
- `typing-adventure/apps/web/src/lib/__tests__/auth-authorized.test.ts`: bỏ mock của gói đã gỡ
- `typing-adventure/apps/web/src/app/api/__tests__/google-account.int.test.ts`: luật tài khoản trên DB thật
- `typing-adventure/apps/web/src/app/(auth)/login/page.tsx`: hiện thông báo lỗi
- `typing-adventure/apps/web/e2e/google-login-error.spec.ts`: e2e cho thông báo lỗi
- `typing-adventure/packages/i18n/src/vi.ts`: ba khoá mới
- `typing-adventure/packages/i18n/src/en.ts`: ba khoá mới
- `typing-adventure/apps/web/package.json`: gỡ `@auth/prisma-adapter`
- `typing-adventure/pnpm-lock.yaml`: gỡ `@auth/prisma-adapter`

## Interface chạm tới
- `resolveGoogleUser(input, db?)`, `findGoogleUser(providerAccountId, db?)` trong `lib/google-account.ts`.
- `googleErrorKey(code)`, `googleErrorPath(code)` trong `lib/google-error.ts`.
- URL `/login?error=GoogleEmailUnverified|GoogleEmailTaken`; `OAuthCallbackError` của Auth.js (ví dụ người dùng bấm huỷ) cũng có thông báo.
- Gỡ dependency `@auth/prisma-adapter`.

## Cách kiểm
- `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` đều qua.
- `pnpm --filter @typing-adventure/web test:integration google-account` với DB schema `wt_*`.
- `pnpm --filter @typing-adventure/web test:e2e google-login-error`.
- Kiểm tay với khoá Google thật: đăng nhập hai lần, `/api/auth/session` có id trùng User trong DB.

Output đỏ trên code cũ (`vitest run google-sign-in`), 8 trong 9 test hỏng cùng một lỗi:

```
FAIL google-sign-in.test.ts > AC-01: signs in although the schema has no Account model
TypeError: Cannot read properties of undefined (reading 'findUnique')
 ❯ Object.getUserByAccount @auth/prisma-adapter/index.js:9:45
 ❯ googleLogin src/lib/__tests__/google-sign-in.test.ts:80:26
```

## Lịch sử
- v1 2026-12-25 16:07: bản đầu.
