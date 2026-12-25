# Plan: Đếm đúng số từ đã gõ

Trạng thái: approved
Lesson/PR: phiếu Hub, chi tiết ở `20261225-wordscompleted-dem-moi-tu-hai.md`

## Mục tiêu
- `wordsCompleted` tăng đúng một lần cho mỗi từ, tại chữ cái cuối.
- `wordCount` của kết quả là số từ đã gõ xong, không phải độ dài đề.
- Không sửa số liệu đã lưu trước đây, không sửa UI, store, API và `types.ts`.

## File thay đổi
- `docs/plans/20261225-dem-dung-so-tu-da-go.md`: plan này
- `docs/plans/20261225-wordscompleted-dem-moi-tu-hai.md`: plan chi tiết của PTL
- `typing-adventure/packages/game-engine/src/__tests__/words-completed.test.ts`: AC-01 đến AC-05
- `typing-adventure/apps/web/src/lib/__tests__/finished-word-count.test.ts`: AC-06
- `typing-adventure/packages/game-engine/src/engine.ts`: `getCompletedWord`, `processKeypress`, `calculateResult`

## Interface chạm tới
- `processKeypress`: phím cách trả `completedWord = null`. Ở chế độ `free`, từ có chữ cuối gõ sai vẫn được cộng vào `wordsCompleted` nhưng `completedWord` là null.
- `calculateResult`: `wordCount` lấy từ `state.wordsCompleted`.

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/game-engine exec vitest run words-completed`: pass
- `pnpm --filter @typing-adventure/web exec vitest run finished-word-count`: pass
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: 0 error

## Lịch sử
- v1 2026-12-25 01:10: bản đầu.
