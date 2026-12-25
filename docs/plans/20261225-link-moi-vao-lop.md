# Plan: Link mời vào lớp học

Trạng thái: approved
Lesson/PR: phiếu Hub, plan của PTL ở `docs/plans/20261225-link-moi-vao-lop-dan-toi-trang.md`

## Mục tiêu
- Mở `/join/{mã}` thấy tên lớp, chọn hồ sơ (mình hoặc con) và vào lớp; hồ sơ con không có email cũng vào được.
- Khách được đưa qua đăng nhập hoặc đăng ký rồi quay lại đúng link mời, `callbackUrl` không đưa ra ngoài trang.
- Không làm: thu hồi mã mời, đổi schema, dependency mới.

## File thay đổi
- `docs/plans/20261225-link-moi-vao-lop-dan-toi-trang.md`: plan của PTL
- `docs/plans/20261225-link-moi-vao-lop.md`: plan này
- `typing-adventure/apps/web/src/app/api/classrooms/join/[code]/route.ts`: API xem lời mời và vào lớp
- `typing-adventure/apps/web/src/app/api/classrooms/join/[code]/__tests__/classroom-join-route.test.ts`: test route
- `typing-adventure/apps/web/src/app/api/__tests__/classroom-join.int.test.ts`: test tích hợp
- `typing-adventure/apps/web/src/lib/api/classroom-join.ts`, `typing-adventure/apps/web/src/lib/api/index.ts`: wrapper client
- `typing-adventure/apps/web/src/lib/callback-path.ts`, `typing-adventure/apps/web/src/lib/__tests__/callback-path.test.ts`: lọc `callbackUrl`
- `typing-adventure/apps/web/src/lib/student-label.ts`, `typing-adventure/apps/web/src/lib/__tests__/student-label.test.ts`: tên hiển thị khi thiếu tên hoặc email
- `typing-adventure/apps/web/src/app/join/[code]/page.tsx`: trang
- `typing-adventure/apps/web/src/components/classroom/JoinClassroom.tsx`, `typing-adventure/apps/web/src/components/classroom/__tests__/JoinClassroom.test.tsx`: giao diện
- `typing-adventure/apps/web/src/middleware.ts`: bắt đăng nhập ở `/join`
- `typing-adventure/apps/web/src/app/(auth)/login/page.tsx`, `typing-adventure/apps/web/src/app/(auth)/register/page.tsx`: quay lại `callbackUrl`
- `typing-adventure/apps/web/src/app/(auth)/__tests__/auth-callback.test.tsx`: test hai trang trên giữ `callbackUrl`
- `typing-adventure/apps/web/src/app/admin/classroom/[id]/page.tsx`: chịu được email và tên trống
- `typing-adventure/packages/i18n/src/vi.ts`, `typing-adventure/packages/i18n/src/en.ts`: khoá `join*`
- `typing-adventure/apps/web/e2e/classroom-join.spec.ts`: E2E

## Interface chạm tới
- `GET /api/classrooms/join/{code}` trả `{ name, profiles: [{ id, name, avatar, joined }] }`.
- `POST /api/classrooms/join/{code}` nhận `{ userId }`, trả `{ joined: true, alreadyMember }`.
- Lỗi chung: 401, 400 và 404 `invite_not_found`, 403 `profile_not_allowed`, 429 kèm `Retry-After`, 500.
- `/login` và `/register` nhận `?callbackUrl=`.

## Cách kiểm
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build` đạt.
- `pnpm --filter @typing-adventure/web test:integration` đạt (cần Postgres, schema `wt_*`).
- `pnpm --filter @typing-adventure/web test:e2e classroom-join.spec.ts auth-guard.spec.ts` đạt.

## Lịch sử
- v1 2026-12-25 15:35: bản đầu. Mục "Cách làm" của plan PTL bị cắt giữa bước 3; phần còn lại lấy theo danh sách file, bảng Requirements và mục Rủi ro. Thêm `auth-callback.test.tsx` vì sandbox không mở được trình duyệt.
