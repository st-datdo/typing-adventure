# Plan: Hồ sơ con dưới tài khoản phụ huynh + đăng nhập bằng PIN hình

Trạng thái: approved
Lesson/PR: Hub task 67233b35 (đề xuất "Tìm hiểu thị trường") · BACKLOG: không

## Mục tiêu
- Hiện tại chỉ đăng nhập được bằng email + mật khẩu hoặc Google. Trẻ 5–8 tuổi không có email, nhà nhiều con phải dùng chế độ khách nên tiến độ không đồng bộ.
- Phụ huynh đã đăng nhập tạo tối đa 6 hồ sơ con, mỗi hồ sơ có tên, avatar emoji và PIN hình gồm 4 lần bấm trong 9 con vật. Màn **"Ai đang chơi?"** (`/who`) cho trẻ chọn avatar rồi bấm 4 con vật để vào. Anh chị em dùng chung máy nhưng tiến độ vẫn tách riêng.
- **Khác đề xuất về cách làm:** mỗi hồ sơ con là **một dòng `User`** có `parentId`, không làm bảng `ChildProfile` riêng rồi chuyển dữ liệu sang `profileId`. Vì thế lịch sử, huy hiệu, record, streak, settings, ChildProgress và daily challenge vẫn gắn theo `userId` như cũ và tự tách theo từng trẻ. **Không phải migrate dữ liệu cũ** và không phải sửa các route đang có.
- Trẻ chỉ vào được hồ sơ khi máy đang có phiên của phụ huynh hoặc của anh chị em cùng nhà. Nhập sai PIN 5 lần liên tiếp thì hồ sơ bị khoá 15 phút. Phụ huynh đặt lại PIN bằng mật khẩu chính. JWT có thêm claim `parentId`.

## Requirements
| ID | EARS | Test |
|---|---|---|
| CP-01 | WHEN kiểm PIN hình THE SYSTEM SHALL để `isValidPin` chỉ trả `true` với chuỗi đúng 4 ký tự, mỗi ký tự thuộc `'0'..'8'`: `"0427"` → true; `"042"`, `"04271"`, `"0429"`, `"ab12"`, `427`, `null` → false. `PIN_ANIMALS` có đúng 9 phần tử khác nhau | `apps/web/src/lib/__tests__/child-profile.test.ts` |
| CP-02 | WHEN ghi một lần sai PIN THE SYSTEM SHALL để `nextPinFailure(failCount, now)` trả `{ failCount: n+1, lockedUntil: null }` khi n+1 < 5, và trả `{ failCount: 0, lockedUntil: now + 900 000 }` khi n+1 = 5. `isPinLocked(lockedUntil, now)` trả true khi và chỉ khi `lockedUntil > now` | `child-profile.test.ts` |
| CP-03 | WHEN gọi `authorizeChildPin({ childId, pin }, household, now)` THE SYSTEM SHALL trả `{ ok: true, user: { id, name, image, parentId } }` và đặt lại `pinFailCount = 0`, `pinLockedUntil = null` chỉ khi đủ 3 điều kiện: `household` (id của phụ huynh hoặc `parentId` của phiên đang dùng) đúng bằng `parentId` của hồ sơ, hồ sơ không bị khoá, và bcrypt khớp PIN. Không có phiên hoặc khác nhà → `{ ok:false, code:'no_access' }` và không ghi DB. Đang khoá → `code:'locked'` (kèm `retryAfterMs`) và không gọi `bcrypt.compare`. Sai PIN → `code:'wrong_pin'` và lưu kết quả `nextPinFailure` | `apps/web/src/lib/__tests__/child-auth.test.ts` |
| CP-04 | WHEN gọi `GET /api/children` THE SYSTEM SHALL trả 401 cho khách. Phụ huynh nhận danh sách con của mình, trẻ nhận danh sách anh chị em cùng `parentId` (gồm cả bản thân). Mỗi mục chỉ có `id`, `name`, `avatar`, sắp theo `createdAt` tăng dần | `apps/web/src/app/api/children/__tests__/children.test.ts` |
| CP-05 | WHEN phụ huynh gọi `POST /api/children` với `{ name (1–30 ký tự), avatar ∈ CHILD_AVATARS, pin hợp lệ }` THE SYSTEM SHALL tạo `User` với `parentId` = id phụ huynh, `email = null`, `pinHash` là bcrypt (khác `pin`), kèm `records`, rồi trả 200 `{ id, name, avatar }` (không có `pinHash`). Khách → 401, phiên của trẻ (`parentId` khác null) → 403, body sai → 400, đã đủ `MAX_CHILDREN` (6) → 409 | `children.test.ts` |
| CP-06 | WHEN phụ huynh gọi `PUT /api/children/[id]/pin` với `{ pin, password }` THE SYSTEM SHALL cập nhật `pinHash`, đặt `pinFailCount = 0`, `pinLockedUntil = null` và trả 200. IF phụ huynh có `passwordHash` mà `password` thiếu hoặc sai THEN trả 403 và không update. Hồ sơ không phải con mình → 404. Phiên của trẻ → 403. PIN sai định dạng → 400 | `apps/web/src/app/api/children/[id]/pin/__tests__/child-pin-reset.test.ts` |
| CP-07 | WHEN trẻ bấm bàn PIN hình THE SYSTEM SHALL render 9 nút có `aria-label` là tên con vật theo `lang`, 4 chấm `data-filled` đúng bằng số lần đã bấm, gọi `onComplete(pin)` đúng một lần ở lần bấm thứ 4 với chuỗi chỉ số (vd `"0427"`); nút xoá bỏ lần bấm cuối | `apps/web/src/components/profiles/__tests__/PicturePinPad.test.tsx` |

## Ngoài phạm vi
- Không làm bảng `ChildProfile` + `profileId`, không chuyển dữ liệu lịch sử. Tài khoản phụ huynh vẫn là một người chơi bình thường như hiện nay.
- Không xoá hay đổi tên hồ sơ con từ màn quản lý. Trẻ vẫn tự đổi tên/avatar được qua `PUT /api/users/me` như hiện nay. Không chuyển một tài khoản email có sẵn thành hồ sơ con.
- Không giới hạn tính năng xã hội cho phiên của trẻ (bạn bè, leaderboard, multiplayer), giữ như mọi user. Có thể làm ở task riêng vì lý do riêng tư.
- PIN chỉ dài đúng 4, không cho chọn 2 hay 3 lần bấm. Không có "Quick Login" nếu chưa có phiên phụ huynh trên máy, và không có mã lớp học cho trường.
- Không thêm IP rate limit riêng cho `/api/auth/callback/child-pin`. Giới hạn số lần thử dựa vào khoá trong DB, và chỉ phiên cùng nhà mới thử PIN được.
- Không viết e2e Playwright (cần DB và phiên thật). Phần nối NextAuth và trang `/who` được kiểm tay.

## Hành vi không đổi
- Đăng nhập email/mật khẩu vẫn chạy qua rate limit theo email+IP: test hồi quy `apps/web/src/app/api/auth/[...nextauth]/__tests__/credentials-limit.test.ts`, `credentials-rc.test.ts`.
- Đăng ký vẫn bắt buộc email, trùng email trả 409: `apps/web/src/app/api/auth/register/__tests__/register-limit.test.ts` và `apps/web/src/app/api/__tests__/auth-leaderboard.int.test.ts` (integration).
- Settings, sessions và daily challenge vẫn lấy `getSessionUser().id`: `settings-daily-goal.test.ts`, `settings-effects.test.ts`, `sessions-plausibility.test.ts`, `daily-challenge-post.test.ts`.
- Khi đăng xuất vẫn xoá settings, daily goal và records ở local. Chỉ gom 3 lệnh đó vào một helper dùng chung, không đổi thứ tự.

## File thay đổi
Test (vai test-writer):
- `typing-adventure/apps/web/src/lib/__tests__/child-profile.test.ts`: mới, CP-01, CP-02
- `typing-adventure/apps/web/src/lib/__tests__/child-auth.test.ts`: mới, CP-03 (mock `@typing-adventure/db`, `bcryptjs`)
- `typing-adventure/apps/web/src/app/api/children/__tests__/children.test.ts`: mới, CP-04, CP-05 (mock db, bcrypt, `@/lib/auth`)
- `typing-adventure/apps/web/src/app/api/children/[id]/pin/__tests__/child-pin-reset.test.ts`: mới, CP-06
- `typing-adventure/apps/web/src/components/profiles/__tests__/PicturePinPad.test.tsx`: mới, CP-07 (`renderToStaticMarkup` cho phần render; gọi handler qua export `pinPadReducer` cho phần bấm)

Code (vai implementer):
- `typing-adventure/packages/db/prisma/schema.prisma`: `User.email String? @unique`; thêm `parentId String?`, quan hệ tự trỏ `parent`/`children` (`@relation("ParentChildren")`, `onDelete: Cascade`), `pinHash String?`, `pinFailCount Int @default(0)`, `pinLockedUntil DateTime?`, `@@index([parentId])`
- `typing-adventure/packages/db/prisma/migrations/20261219190000_child_profiles/migration.sql`: mới. Bỏ NOT NULL của `email`, thêm 4 cột, index và FK. Không có DROP
- `typing-adventure/apps/web/src/lib/child-profile.ts`: mới, hàm thuần: `PIN_ANIMALS`, `PIN_LENGTH`, `isValidPin`, `PIN_MAX_FAILS`, `PIN_LOCK_MS`, `nextPinFailure`, `isPinLocked`, `MAX_CHILDREN`, `CHILD_AVATARS`
- `typing-adventure/apps/web/src/lib/child-auth.ts`: mới, `authorizeChildPin` (Prisma + bcrypt, trả union `ok`/`code`) và `householdIdOf(sessionUser)`
- `typing-adventure/apps/web/src/lib/auth.ts`: thêm `Credentials({ id: 'child-pin' })`. `authorize` lấy phiên hiện tại bằng `auth()`, gọi `authorizeChildPin`, lỗi thì ném lớp con của `CredentialsSignin` mang `code`. `jwt` gán `token.parentId`, `session` gán `session.user.parentId`. `getSessionUser` trả thêm `parentId: string | null`
- `typing-adventure/apps/web/src/types/next-auth.d.ts`: mới, module augmentation cho `Session.user.id/parentId`, `User.parentId`, `JWT.id/parentId`
- `typing-adventure/apps/web/src/app/api/children/route.ts`: mới, GET và POST (zod, `ok`/`err`/`unauthorized`)
- `typing-adventure/apps/web/src/app/api/children/[id]/pin/route.ts`: mới, PUT
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/export/route.ts`: `csvEscape(member.user.email ?? '')` vì email giờ nullable (sửa lỗi typecheck)
- `typing-adventure/apps/web/src/lib/api/children.ts`: mới, wrapper `getChildren`, `createChild`, `resetChildPin`
- `typing-adventure/apps/web/src/lib/api/index.ts`: export wrapper mới
- `typing-adventure/apps/web/src/lib/api/users.ts`: `UserProfile.email: string | null`
- `typing-adventure/apps/web/src/stores/clear-user-stores.ts`: mới, `clearUserLocalStores()` (settings, daily goal, records), GameEngine và `/who` cùng dùng
- `typing-adventure/apps/web/src/components/profiles/PicturePinPad.tsx`: mới, lưới 3×3 con vật, 4 chấm, nút xoá, export `pinPadReducer`
- `typing-adventure/apps/web/src/components/profiles/WhoIsPlaying.tsx`: mới. Lưới avatar → PicturePinPad → `signIn('child-pin', { childId, pin, redirect: false })`. Thành công thì `clearUserLocalStores()` rồi về `/`. Lỗi thì hiện thông báo theo `result.code`. Có ô "Phụ huynh" để đăng xuất rồi sang `/login`. Khách thì thấy lời nhắc đăng nhập
- `typing-adventure/apps/web/src/components/profiles/ChildManager.tsx`: mới, chỉ hiện với phiên phụ huynh: form thêm con (tên, avatar, PIN 2 lần) và đặt lại PIN (PIN mới + mật khẩu chính)
- `typing-adventure/apps/web/src/app/(auth)/who/page.tsx`: mới, trang "Ai đang chơi?"
- `typing-adventure/apps/web/src/app/(auth)/login/page.tsx`: thêm link "👧 Trẻ vào bằng hình" → `/who`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: thêm chip 👨‍👩‍👧 → `/who` khi đã đăng nhập, `handleSignOut` dùng `clearUserLocalStores`
- `typing-adventure/apps/web/src/styles/auth.css`: style lưới avatar, bàn PIN (nút ≥ 64px, có focus ring)
- `typing-adventure/packages/i18n/src/vi.ts`: key `who*`, `pinAnimal0..8`, `childAdd*`, `childPinReset*`, `childErr*`
- `typing-adventure/packages/i18n/src/en.ts`: các key tương ứng
- `docs/plans/`: file plan này do Hub ghi sau khi duyệt

## Interface chạm tới
- DB: `User.email` thành nullable (Postgres cho nhiều NULL trong unique). Thêm `parentId`, `pinHash`, `pinFailCount`, `pinLockedUntil` và quan hệ `parent`/`children`. Có migration mới, không có data migration.
- Route mới (trả qua `ok()`/`err()`/`unauthorized()`):
  - `GET /api/children` → `{ id, name, avatar }[]`
  - `POST /api/children` body `{ name, avatar, pin }` → `{ id, name, avatar }`
  - `PUT /api/children/[id]/pin` body `{ pin, password? }` → `{ id }`
- NextAuth: provider mới `child-pin` với credentials `{ childId, pin }`, callback là `/api/auth/callback/child-pin` (wrapper POST trong `[...nextauth]/route.ts` không đổi). Mã lỗi client nhận qua `signIn(...).code`: `no_access` | `locked` | `wrong_pin`. JWT/Session có thêm `parentId: string | null`.
- `getSessionUser()` trả thêm `parentId`.
- Export mới ở web: `lib/child-profile.ts`, `authorizeChildPin(input, household: string | null, now: number, db = prisma)`, `clearUserLocalStores()`, `PicturePinPad`, `pinPadReducer`.
- Không thêm env hay dependency (dùng `bcryptjs`, `zod` sẵn có). PIN được hash bằng bcrypt cost 10.
- Rủi ro cần kiểm khi làm: gọi `auth()` bên trong `authorize` trên next-auth 5.0.0-beta.31. Nếu không đọc được phiên thì đổi sang `getToken({ req: request, secret: process.env.AUTH_SECRET })` từ `next-auth/jwt` (tra Context7 trước) và ghi vào Lịch sử.

## Cách kiểm
```bash
cd typing-adventure
pnpm --filter @typing-adventure/db db:generate
pnpm --filter @typing-adventure/web exec vitest run child-profile child-auth children child-pin-reset PicturePinPad
pnpm test && pnpm typecheck && pnpm lint          # 0 lỗi lint
bash ../scripts/ci/check-tdd-commits.sh origin/main HEAD
```
- Pha test-writer: test CP-* phải đỏ đúng lý do: không import được `../child-profile`, `../child-auth`, `../route` của `api/children`, `PicturePinPad`.
- Pha implementer: tất cả xanh. Nếu có Postgres local thì chạy `pnpm --filter @typing-adventure/db db:migrate` (hoặc `prisma migrate diff`) để kiểm tra `migration.sql` khớp schema. Không có DB thì ghi rõ trong tóm tắt.
- Thử tay với `pnpm dev` và DB local:
  1. Đăng nhập phụ huynh, vào `/who`, thêm 2 con.
  2. Chọn con A, nhập PIN đúng thì về trang chủ với tên A. Chơi 1 ván.
  3. Vào `/who`, chọn con B, nhập PIN sai 5 lần thì thấy thông báo khoá. Nhập đúng PIN thì vào được B, lịch sử của B trống.
  4. Phụ huynh đăng nhập lại và đặt lại PIN của B bằng mật khẩu chính.
  5. Ở cửa sổ ẩn danh, mở `/who` thì thấy lời nhắc đăng nhập.
- Commit: `test(child-profiles): CP-01..CP-07` (gồm plan), sau đó `feat(child-profiles): ...` (không sửa file test).

## Lịch sử
- v1 2026-12-19 19:00: bản đầu.
- 19/12/2026: duyệt
- v2 2026-12-19 19:15: test-writer chốt interface `PicturePinPad`: props `{ lang, onComplete, defaultValue? }`, `pinPadReducer(state: PinPadState, { type: 'press', index } | { type: 'back' })`, `PinPadState = { value: string; completed: string | null }`. Test CP-04 chỉ kiểm `success` và `data`, nên `GET /api/children` được trả thêm `meta` theo rule list endpoint.
- v3 2026-12-19 20:12: implementer.
  - `auth.ts` không dùng `import { CredentialsSignin }` (mock `next-auth` trong `auth-authorized.test.ts` chỉ có `default`) mà đọc `CredentialsSignin` qua namespace import, chỉ lúc ném lỗi.
  - `next-auth.d.ts` không augment `JWT` vì `next-auth/jwt` không merge trên beta.31. Callback `session` tự kiểm `typeof token.id/parentId === 'string'`.
  - `PUT /api/children/[id]/pin` có thêm rate limit 5 lần sai mật khẩu / 15 phút theo user (trả 429), để không thành chỗ đoán mật khẩu phụ huynh.
  - `GET /api/children` trả `meta { total, page: 1, limit: 6 }`.
  - `migration.sql` sinh bằng `prisma migrate diff` vì không có DB local.
- v4 2026-12-19 20:40: sửa theo review L7 (lách khoá PIN bằng request song song). `authorizeChildPin` giờ chạy tuần tự theo từng hồ sơ trong một process (hàng đợi tối đa 10 lượt, quá thì trả `locked`). Lượt sai PIN ghi bằng `update` có điều kiện `pinFailCount`/`pinLockedUntil`, gặp P2025 thì đọc lại rồi thử lại, nếu thấy đã khoá thì trả `locked`. Lượt đúng PIN đọc lại hồ sơ trước khi reset. Còn hở: chạy nhiều instance thì hàng đợi không chung, nên lượt đúng PIN vẫn có thể chen vào lúc khoá vừa bật. Muốn đóng hẳn chỗ này cần ghi trước một lần thử rồi mới so PIN, mà test CP-03 hiện không cho.
- v5 2026-12-19 20:55: sửa theo review L7 vòng 2. `PUT /api/children/[id]/pin` thôi dùng `createRateLimiter` (vì nó tính cả lần nhập đúng mật khẩu), đổi sang bộ đếm riêng cho từng phụ huynh. Mỗi lượt giữ một chỗ trước khi so mật khẩu và trả lại chỗ nếu mật khẩu đúng. Kết quả là chỉ lần sai mới bị tính (5 lần / 15 phút), còn request song song cũng không vượt được 5. `ChildManager` hiện `authRateLimited` khi gặp 429.
