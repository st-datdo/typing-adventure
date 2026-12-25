# Plan: Công tắc tương phản cao

Trạng thái: approved (PTL duyệt trong `20261225-tro-nang-cong-tac-tuong-phan-c.md`)
Lesson/PR: chưa có

## Mục tiêu
- AC-01..AC-07 theo bảng Requirements của plan PTL: công tắc trong nhóm "Trợ năng", mặc định tắt; khi bật, chữ ở màn gõ và menu đạt từ 4,5:1 trên cả 3 theme, trạng thái chữ phân biệt được bằng hình dạng.
- Khi tắt, `<html>` không có `data-high-contrast` và không rule mới nào có hiệu lực.
- Cố ý không làm: sửa `tokens.css`, `game.css`, `ui.css`, `fx.css`, `decor.css`; đổi schema Prisma; tăng `version` của persist; cam kết 4,5:1 cho trang đua, admin, mini game và chế độ bé nhỏ.

## File thay đổi
- `docs/plans/20261225-tro-nang-cong-tac-tuong-phan-c.md`: plan của PTL
- `docs/plans/20261225-tuong-phan-cao.md`: plan này
- `typing-adventure/apps/web/src/styles/high-contrast.css`: bảng màu và rule khi bật
- `typing-adventure/apps/web/src/styles/globals.css`: import cuối danh sách
- `typing-adventure/apps/web/src/styles/__tests__/high-contrast.test.ts`: AC-02, AC-03, AC-04
- `typing-adventure/apps/web/src/lib/boot-script.ts`: đặt thuộc tính trước khi vẽ
- `typing-adventure/apps/web/src/lib/__tests__/boot-script.test.ts`: AC-05
- `typing-adventure/apps/web/src/components/ui/ThemeApplier.tsx`: đặt/gỡ thuộc tính
- `typing-adventure/apps/web/src/components/ui/__tests__/ThemeApplier-high-contrast.test.tsx`: AC-04, AC-05
- `typing-adventure/apps/web/src/components/settings/AccessibilityFields.tsx`: công tắc thứ hai
- `typing-adventure/apps/web/src/components/settings/__tests__/AccessibilityFields-high-contrast.test.tsx`: AC-01
- `typing-adventure/apps/web/src/components/settings/__tests__/AccessibilityFields.test.tsx`: thêm prop mới của view
- `typing-adventure/apps/web/src/stores/settings-store.ts`: `highContrast`
- `typing-adventure/apps/web/src/stores/__tests__/settings-high-contrast.test.ts`: AC-05, AC-06
- `typing-adventure/apps/web/src/app/api/users/me/settings/route.ts`: validate `highContrast`
- `typing-adventure/apps/web/src/app/api/users/me/settings/__tests__/settings-high-contrast.test.ts`: AC-07
- `typing-adventure/packages/i18n/src/vi.ts`: chữ tiếng Việt
- `typing-adventure/packages/i18n/src/en.ts`: chữ tiếng Anh
- `typing-adventure/apps/web/e2e/high-contrast.spec.ts`: AC-01..AC-05
- `typing-adventure/apps/web/e2e/readable-font.spec.ts`: nhóm có hai công tắc nên chọn công tắc đầu

## Interface chạm tới
- Store: `highContrast: boolean`, `setHighContrast(value: boolean)`.
- HTTP: `PUT /api/users/me/settings` nhận thêm `highContrast?: boolean`.
- DOM: `<html data-high-contrast="true">` khi bật.
- `AccessibilityFieldsView` thêm prop `highContrast`, `onHighContrastChange`.
- Env/dependency mới: không.

## Cách kiểm
- `pnpm --filter @typing-adventure/web exec vitest run high-contrast boot-script kr-tokens AccessibilityFields`: xanh.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: không lỗi.
- `pnpm --filter @typing-adventure/web test:e2e high-contrast.spec.ts readable-font.spec.ts`: xanh, cần máy có trình duyệt.

## Lịch sử
- v1 2026-12-25 12:10: bản đầu. Mục "Cách làm" 4a của plan PTL bị cắt giữa chừng; bảng màu colorful, dark và các rule còn lại lấy theo Requirements và Rủi ro.
