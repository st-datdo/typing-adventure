# Plan: Bàn phím lớn không render lại ở mỗi khung hình

Trạng thái: approved
Lesson/PR: phiếu Hub `20261224-mini-game-thien-thach-va-bong`

## Mục tiêu
- Khi chơi Bóng bay hoặc Thiên thạch mà không gõ phím, `BigKeyboard` không render lại (AC-01).
- Hiệu ứng phím đúng, phím sai, chạm màn hình và markup giữ như cũ (AC-02 đến AC-06).
- Không làm: sửa `MeteorGame`, `BalloonGame`, `useLittleVoice`, `packages/game-engine`; giảm render của vật thể trên trời.

## File thay đổi
- `docs/plans/20261224-mini-game-thien-thach-va-bong.md`: plan gốc của PTL, có Requirements AC-01..AC-06
- `docs/plans/20261224-ban-phim-lon-khong-render-lai.md`: plan này
- `typing-adventure/apps/web/src/components/little/BigKeyboard.tsx`: bọc `memo` với so sánh mặc định
- `typing-adventure/apps/web/src/components/little/__tests__/BigKeyboard.test.tsx`: test AC-05
- `typing-adventure/apps/web/e2e/big-keyboard-render.spec.ts`: test AC-01 đến AC-04

## Interface chạm tới
- `BigKeyboard` giữ tên và props, đổi từ function component sang component `memo`.

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run BigKeyboard games-ui`: pass.
- `PORT=3100 pnpm --filter @typing-adventure/web exec playwright test big-keyboard-render`: pass; AC-01 đỏ khi chưa có `memo`.
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build`: 0 error.

## Lịch sử
- v1 2026-12-24 23:49: bản đầu.
- v2: e2e Thiên thạch chọn nhóm phím "Hàng giữa" trước khi bắt đầu. Nhóm mặc định "Tất cả" lấy bài cuối của `LESSONS`, nay là bài ký hiệu, nên thiên thạch không có chữ cái để gõ đúng. Lỗi có sẵn này nằm ngoài phạm vi phiếu.
