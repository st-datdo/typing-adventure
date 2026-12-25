# Plan: Xoá kết quả bài thi gõ khi đổi hồ sơ hoặc đăng xuất

Trạng thái: approved
Lesson/PR: phiếu "clearUserLocalStores bỏ sót kết quả bài thi gõ"

## Mục tiêu
- Đổi hồ sơ ở `/who` hoặc đăng xuất thì kết quả bài thi gõ của bé trước bị xoá, bé sau không xem và in được chứng nhận của bé trước.
- Tải lại trang khi không đổi người dùng thì chứng nhận vẫn còn.
- Không làm: giữ chứng nhận riêng cho từng bé. Kết quả chỉ lưu trên máy nên sau khi đổi hồ sơ, bé trước phải thi lại.
- Không làm: `campaign-store` cũng persist khoá chung và không có `clearAll`; cần một phiếu khác.

## File thay đổi
- `docs/plans/20261225-xoa-ket-qua-bai-thi-khi-doi-ho-so.md`: plan này.
- `docs/plans/20261225-clearuserlocalstores-bo-sot-ke.md`: plan của PTL.
- `typing-adventure/apps/web/src/stores/typing-test-store.ts`: thêm `clearAll`.
- `typing-adventure/apps/web/src/stores/clear-user-stores.ts`: gọi `clearAll` của typing-test-store.
- `typing-adventure/apps/web/src/stores/__tests__/typing-test-store.test.ts`: AC-01.
- `typing-adventure/apps/web/src/stores/__tests__/clear-user-stores.test.ts`: AC-02, AC-03.
- `typing-adventure/apps/web/e2e/certificate-profile-switch.spec.ts`: AC-04, AC-05.

## Interface chạm tới
- `useTypingTestStore` có thêm action `clearAll(): void`. Khoá localStorage, `partialize` và `version` giữ nguyên.

## Cách kiểm
Từ `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run typing-test-store clear-user-stores`: xanh.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: không lỗi.
- `pnpm --filter @typing-adventure/web test:e2e certificate-profile-switch.spec.ts`: xanh (cần trình duyệt).

## Lịch sử
- v1 2026-12-25 14:37: bản đầu.
