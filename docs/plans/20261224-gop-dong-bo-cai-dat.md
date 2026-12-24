# Plan: Gộp thay đổi cài đặt và hồ sơ trước khi đồng bộ lên server

Trạng thái: approved
Lesson/PR: phiếu Hub `20261224-syncsettingstodb-dung-chung-mo`

## Mục tiêu
- Đổi nhiều cài đặt trong 300ms thì server nhận đủ mọi trường trong một request (AC-01, AC-02).
- Đăng xuất hoặc xoá dữ liệu thì bỏ hết thay đổi đang chờ (AC-03).
- Gõ tên chỉ gửi một request sau 500ms, không gửi tên trống (AC-04, AC-05); khách không gọi API (AC-06).
- Không làm: gửi nốt khi rời trang, sửa `SettingsPanel`, `useProfileSync`, `users.ts` hay API route.

## File thay đổi
- `docs/plans/20261224-syncsettingstodb-dung-chung-mo.md`: plan gốc của PTL, có Requirements AC-01..AC-06
- `docs/plans/20261224-gop-dong-bo-cai-dat.md`: plan này
- `typing-adventure/apps/web/src/lib/debounced-patch.ts`: hàng đợi gộp patch có debounce
- `typing-adventure/apps/web/src/lib/__tests__/debounced-patch.test.ts`: test hàng đợi
- `typing-adventure/apps/web/src/stores/settings-store.ts`: dùng hai hàng đợi settings 300ms và profile 500ms
- `typing-adventure/apps/web/src/stores/__tests__/settings-sync.test.ts`: test AC-01 đến AC-06

## Interface chạm tới
- `createDebouncedPatch<T extends object>(send: (patch: Partial<T>) => void, delayMs: number)`: trả về `push(patch)`, `drop(key)`, `cancel()`

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run settings debounced-patch`: pass.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: 0 error.

## Lịch sử
- v1 2026-12-24 23:48: bản đầu.
