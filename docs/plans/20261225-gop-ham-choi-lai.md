# Plan: Gộp hàm chơi lại và ngắt giọng đọc

Trạng thái: approved
Lesson/PR: phiếu Hub `20261225-ba-ham-choi-lai-trung-nhau-ban`

## Mục tiêu
- Bấm chơi lại (thanh trên hoặc bảng kết quả) thì giọng đang đọc từ của ván cũ dừng ngay, trước khi mở ván mới (AC-01, AC-02, AC-03).
- Màn chơi chính chỉ có một đường chơi lại: `playAgain` của `useGameEngine` gọi `resetGame` của game store (AC-04, AC-05).
- Không làm: hủy giọng đọc khi đổi chế độ, đổi cấp độ, luyện phím yếu hay nhập văn bản.

## File thay đổi
- `docs/plans/20261225-gop-ham-choi-lai.md`: plan này
- `docs/plans/20261225-ba-ham-choi-lai-trung-nhau-ban.md`: plan của PTL
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`: thêm `playAgain`, bỏ `focusInput`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: `handlePlayAgain` gọi `playAgain` rồi focus
- `typing-adventure/apps/web/src/hooks/__tests__/useGameEngine-play-again.test.tsx`: AC-01, AC-04, AC-06
- `typing-adventure/apps/web/e2e/play-again-speech.spec.ts`: AC-02, AC-03

`game-store.ts` và test của nó giữ nguyên: phiếu a35f69ad (#95) đã biến `resetGame` thành hàm chơi lại duy nhất, nhớ nguồn bài, và test EM-07 đã gọi đúng chữ ký mới.

## Interface chạm tới
- `useGameEngine()`: thêm `playAgain: () => void`, bỏ `focusInput`.

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run useGameEngine-play-again game-store`
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`
- `pnpm --filter @typing-adventure/web test:e2e play-again-speech play-again-source kr-result`

## Lịch sử
- v1 2026-12-25 12:55: bản đầu.
