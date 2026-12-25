# Plan: Khung admin kiểm quyền bằng hồ sơ, không gọi API thống kê

Trạng thái: approved
Lesson/PR: Hub, plan gốc của PTL: `docs/plans/20261225-khung-admin-goi-ca-api-thong-k.md`

## Mục tiêu

- Khung admin lấy role từ `/api/users/me`; `/api/admin/stats` chỉ do trang Dashboard gọi.
- Session tải lại với cùng user id thì không kiểm quyền lại, không gỡ trang đang mở.
- Lỗi khi kiểm quyền hiện màn riêng có nút thử lại, không hiện thành "Access denied".
- Không làm: đổi SessionProvider, trang Dashboard, API hay `requireAdmin`; không đưa chữ khu admin vào i18n.

## File thay đổi

- `typing-adventure/apps/web/src/lib/admin-access.ts`: logic kiểm quyền và chọn màn hình
- `typing-adventure/apps/web/src/lib/__tests__/admin-access.test.ts`: unit test cho logic trên
- `typing-adventure/apps/web/src/lib/__tests__/admin-guard.test.ts`: giữ hành vi của `requireAdmin`
- `typing-adventure/apps/web/src/app/admin/layout.tsx`: dùng logic mới
- `typing-adventure/apps/web/e2e/admin-access.spec.ts`: hành vi trên trình duyệt

## Interface chạm tới

- `checkAdminAccess(userId, loadProfile?)`, `resolveAdminView({ status, userId, check })`, type `AdminCheck`
- Route HTTP, env, dependency mới: không

## Cách kiểm

- `pnpm typecheck`, `pnpm lint`, `pnpm test`: không lỗi.
- `AUTH_SECRET=e2e-local-only PORT=<cổng trống> pnpm --filter @typing-adventure/web test:e2e admin-access auth-guard`: xanh, không có test bị skip.

## Lịch sử

- v1 2026-12-25 04:58: bản đầu.
