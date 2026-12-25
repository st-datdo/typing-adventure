# Plan: "Chơi lại" mở lại đúng bài đang luyện

Trạng thái: approved
Lesson/PR: phiếu Hub `20261225-choi-lai-sau-bai-luyen-phim-ye`

## Mục tiêu
- "Chơi lại" và nút bắt đầu lại giữ văn bản tự nhập, hoặc mở bài luyện mới với đủ phím yếu cũ (AC-01, AC-02).
- Chỉ còn một hàm chơi lại là `resetGame` của game store (AC-03 đến AC-06).
- Bấm thẻ chế độ đang chọn trong menu thì thoát bài tự nhập hoặc bài phím yếu (AC-07).
- Không làm: lưu nguồn của ván qua lần tải trang.

## File thay đổi
- `docs/plans/20261225-choi-lai-sau-bai-luyen-phim-ye.md`: plan của PTL
- `docs/plans/20261225-choi-lai-dung-bai.md`: plan này
- `typing-adventure/apps/web/src/stores/game-store.ts`: `source`, `resetGame` rẽ theo nguồn
- `typing-adventure/apps/web/src/stores/__tests__/game-store-play-again.test.ts`: test AC-01 đến AC-05
- `typing-adventure/apps/web/src/stores/__tests__/game-store-error-mode.test.ts`: đổi lời gọi `resetGame`
- `typing-adventure/apps/web/src/stores/__tests__/game-store-lesson-pack.test.ts`: đổi lời gọi `resetGame` (ngoài plan của PTL, cần vì đổi chữ ký)
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`: bỏ `resetGame`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: `handlePlayAgain` gọi store
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`: cho bấm lại chế độ đang chọn khi nguồn không phải ván thường
- `typing-adventure/apps/web/src/components/layout/__tests__/SideNav-practice-exit.test.tsx`: test AC-07
- `typing-adventure/apps/web/e2e/play-again-source.spec.ts`: e2e AC-01, AC-07

## Interface chạm tới
- Store: type `GameSource`, field `source`, `resetGame(level, wordCount)`
- `useGameEngine()` không còn trả về `resetGame`

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run game-store SideNav`: xanh hết.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: không lỗi.
- `pnpm --filter @typing-adventure/web test:e2e play-again-source kr-result kr-sidenav`: cần máy có trình duyệt.

## Lịch sử
- v1 2026-12-25 11:31: bản đầu. Plan của PTL bị cắt giữa bước 5 (SideNav); phần thiếu suy từ AC-07 và mục Rủi ro.
