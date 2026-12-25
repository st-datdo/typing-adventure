# Plan: Phông dễ đọc và nhóm cài đặt Trợ năng

Trạng thái: approved (PTL duyệt trong `20261225-tro-nang-them-nhom-cai-dat-tro.md`)
Lesson/PR: chưa có

## Mục tiêu
- RF-01: Cài đặt có nhóm "Trợ năng" (en: "Accessibility") ở component `AccessibilityFields`, chứa công tắc phông dễ đọc có tên trợ năng, mặc định tắt.
- RF-02: Bật thì menu, chữ trong màn gõ và phím ảo đổi sang Lexend ngay; tắt thì trở lại Baloo 2 và `<html>` không còn `data-font`.
- RF-03: Khi bật, mọi nguyên âm tiếng Việt đủ dấu thanh (thường, hoa) và đ/Đ được vẽ hoàn toàn bằng Lexend.
- RF-04: Lựa chọn còn nguyên sau khi tải lại, script khởi động áp dụng trước React; dữ liệu hỏng thì bỏ qua, cách chọn theme không đổi.
- RF-05: Đã đăng nhập thì đồng bộ `readableFont` sau debounce, khách thì không gọi API; `loadFromServer` chỉ nhận boolean; `clearAll` về `false`.
- RF-06: `PUT /api/users/me/settings` nhận boolean và gộp; kiểu khác trả 400, không ghi DB.
- Cố ý không làm: sửa `game.css`, đổi schema Prisma, tăng `version` của persist.

## File thay đổi
- `docs/plans/20261225-tro-nang-them-nhom-cai-dat-tro.md`: plan của PTL
- `docs/plans/20261225-phong-de-doc.md`: plan này
- `typing-adventure/apps/web/src/app/layout.tsx`: nạp Lexend, dùng `BOOT_SCRIPT`
- `typing-adventure/apps/web/src/lib/boot-script.ts`: script khởi động theme và phông
- `typing-adventure/apps/web/src/lib/__tests__/boot-script.test.ts`: RF-04
- `typing-adventure/apps/web/src/styles/tokens.css`: `--font-kid` khi `data-font='readable'`
- `typing-adventure/apps/web/src/styles/__tests__/readable-font.test.ts`: RF-02
- `typing-adventure/apps/web/src/components/ui/ThemeApplier.tsx`: đặt/gỡ `data-font`
- `typing-adventure/apps/web/src/components/settings/AccessibilityFields.tsx`: nhóm Trợ năng
- `typing-adventure/apps/web/src/components/settings/__tests__/AccessibilityFields.test.tsx`: RF-01
- `typing-adventure/apps/web/src/components/settings/SettingsPanel.tsx`: gắn nhóm mới
- `typing-adventure/apps/web/src/stores/settings-store.ts`: `readableFont`
- `typing-adventure/apps/web/src/stores/__tests__/settings-readable-font.test.ts`: RF-05
- `typing-adventure/apps/web/src/app/api/users/me/settings/route.ts`: validate `readableFont`
- `typing-adventure/apps/web/src/app/api/users/me/settings/__tests__/settings-readable-font.test.ts`: RF-06
- `typing-adventure/packages/i18n/src/vi.ts`: chữ tiếng Việt
- `typing-adventure/packages/i18n/src/en.ts`: chữ tiếng Anh
- `typing-adventure/apps/web/e2e/readable-font.spec.ts`: RF-01..RF-04

## Interface chạm tới
- Store: `readableFont: boolean`, `setReadableFont(value: boolean)`.
- HTTP: `PUT /api/users/me/settings` nhận thêm `readableFont?: boolean`.
- Export mới: `BOOT_SCRIPT`, `AccessibilityFields`, `AccessibilityFieldsView`.
- Env/dependency mới: không.

## Cách kiểm
- `pnpm --filter @typing-adventure/web exec vitest run readable-font boot-script AccessibilityFields kr-tokens settings`: xanh.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: không lỗi.
- `pnpm --filter @typing-adventure/web test:e2e readable-font.spec.ts kr-layout.spec.ts hf-layout.spec.ts fx-settings.spec.ts`: xanh.

## Lịch sử
- v1 2026-12-25 00:28: bản đầu.
