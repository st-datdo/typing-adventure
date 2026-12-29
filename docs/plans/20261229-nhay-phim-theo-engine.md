# Plan: Nháy phím ở màn gõ chính theo kết quả của engine

Trạng thái: approved
Lesson/PR: phiếu Hub `20261229-doflash-o-man-go-chinh-tu-cham.md`

## Mục tiêu
- Phím nháy xanh/đỏ theo `isCorrect` của engine, nên khi `needsBackspace` đang chặn thì nháy đỏ, khớp với tiếng báo sai.
- Chạm phím ảo cũng nháy, đúng một lần mỗi lần chạm; Backspace không nháy.
- Không làm: sửa `packages/game-engine`, `Keyboard.tsx`, màn đua, Bản đồ phiêu lưu, nháy riêng cho cụm phím số.

## File thay đổi
- `docs/plans/20261229-nhay-phim-theo-engine.md`: plan này
- `docs/plans/20261229-doflash-o-man-go-chinh-tu-cham.md`: plan của PTL
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`: báo kết quả từng phím qua `onKeyResult`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: `doFlash` nhận `isCorrect`, chỉ truyền vào hook
- `typing-adventure/apps/web/src/hooks/__tests__/useGameEngine-key-result.test.tsx`: test AC-01, AC-03
- `typing-adventure/apps/web/src/components/game/__tests__/GameEngine-key-flash.test.tsx`: test AC-02

## Interface chạm tới
- `useGameEngine(onKeyResult?: (char: string, isCorrect: boolean) => void)`: thêm tham số tuỳ chọn, object trả về giữ nguyên.

## Cách kiểm
Trong `typing-adventure`:
- `pnpm --filter @typing-adventure/web exec vitest run useGameEngine-key-result GameEngine-key-flash useGameEngine-play-again Keyboard.test keyboard-visual`: pass
- `pnpm --filter @typing-adventure/web typecheck` và `lint`: 0 error

## Lịch sử
- v1 2026-12-29 16:08: bản đầu.
