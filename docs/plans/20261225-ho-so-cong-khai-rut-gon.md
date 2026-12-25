# Plan: Hồ sơ công khai rút gọn

Trạng thái: approved
Lesson/PR: phiếu Hub "Bảng xếp hạng che tên nhưng API hồ sơ công khai trả tên đầy đủ và lịch sử chơi cho khách"

## Mục tiêu
- Khách và người lạ mở hồ sơ từ bảng xếp hạng chỉ thấy tên đã che, avatar và thành tích tổng quát; lịch sử ván chỉ trả cho người có quyền.
- Chính chủ, bạn bè đã chấp nhận và người cùng gia đình vẫn thấy hồ sơ đầy đủ như trước.
- Tên từ 1 đến 3 ký tự cũng được che trên mọi bảng xếp hạng dùng `maskName`.
- Không làm: che tên người nhận trong mục `sent` của `/api/friends/requests` (cần phiếu riêng); quyền riêng cho giáo viên và admin ở `/profile`.

## File thay đổi
- `docs/plans/20261225-ho-so-cong-khai-rut-gon.md`: plan này
- `docs/plans/20261225-bang-xep-hang-che-ten-nhung-ap.md`: plan của PTL
- `typing-adventure/apps/web/src/lib/mask-name.ts`: che tên ngắn, tách ký tự theo NFC
- `typing-adventure/apps/web/src/lib/profile-access.ts`: luật ai được xem hồ sơ đầy đủ
- `typing-adventure/apps/web/src/lib/__tests__/mask-name.test.ts`: AC-04
- `typing-adventure/apps/web/src/lib/__tests__/profile-access.test.ts`: AC-02
- `typing-adventure/apps/web/src/app/api/users/[id]/route.ts`: bản đầy đủ hoặc rút gọn
- `typing-adventure/apps/web/src/app/api/users/[id]/sessions/route.ts`: 401, 403
- `typing-adventure/apps/web/src/app/api/users/[id]/__tests__/public-profile-streak.test.ts`: mock phiên chính chủ
- `typing-adventure/apps/web/src/app/api/users/[id]/__tests__/public-profile-privacy.test.ts`: AC-01, AC-02
- `typing-adventure/apps/web/src/app/api/users/[id]/sessions/__tests__/user-sessions-access.test.ts`: AC-03
- `typing-adventure/apps/web/src/app/api/daily-challenge/leaderboard/__tests__/daily-leaderboard.test.ts`: tên ngắn đã che
- `typing-adventure/apps/web/src/app/(social)/profile/[id]/page.tsx`: hiển thị bản rút gọn
- `typing-adventure/packages/i18n/src/vi.ts`: ghi chú rút gọn
- `typing-adventure/packages/i18n/src/en.ts`: ghi chú rút gọn
- `typing-adventure/apps/web/e2e/profile-privacy.spec.ts`: AC-05, AC-06

## Interface chạm tới
- `canViewFullProfile(viewer: SessionUser | null, targetId: string): Promise<boolean>` (mới).
- `maskName`: tên 0 hoặc 1 ký tự thành `***`, 2 đến 3 ký tự thành ký tự đầu + `***`.
- `GET /api/users/[id]`: thêm `limited`; `limited: true` chỉ có id, name, avatar, records tổng quát, achievements (achievementId).
- `GET /api/users/[id]/sessions`: thêm 401 cho khách, 403 cho người không có quyền.
- i18n: `profileLimitedNote`.

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run mask-name profile-access public-profile user-sessions-access daily-leaderboard leaderboard-routes`: xanh.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: không lỗi.
- `pnpm --filter @typing-adventure/web test:e2e profile-privacy`: xanh (cần trình duyệt).

## Lịch sử
- v1 2026-12-25 13:22: bản đầu, theo plan của PTL.
