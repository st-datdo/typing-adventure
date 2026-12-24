# Plan: Luyện chữ yếu ra đúng phím yếu

Trạng thái: approved
Lesson/PR: phiếu Hub `20261224-handlepracticeweak-tu-chon-tu`

## Mục tiêu
- Bài "Luyện chữ yếu" chứa đúng phím bé vừa gõ sai, kể cả q, z, số và ký hiệu (AC-01 đến AC-05).
- Việc chọn từ nằm trong `packages/game-engine`; store gọi engine, component gọi store (AC-06, AC-07).
- Không làm: giữ bàn phím numpad cho bài luyện, lặp lại bài luyện khi bấm "Chơi lại".

## File thay đổi
- `docs/plans/20261224-handlepracticeweak-tu-chon-tu.md`: plan của PTL
- `docs/plans/20261224-luyen-dung-phim-yeu.md`: plan này
- `typing-adventure/packages/game-engine/src/weak-practice.ts`: sinh từ và tạo ván luyện
- `typing-adventure/packages/game-engine/src/words.ts`: export `pickIndex`
- `typing-adventure/packages/game-engine/src/index.ts`: export hai hàm mới
- `typing-adventure/packages/game-engine/src/__tests__/weak-practice.test.ts`: test AC-01 đến AC-05
- `typing-adventure/apps/web/src/stores/game-store.ts`: action `startWeakPractice`
- `typing-adventure/apps/web/src/stores/__tests__/game-store-weak-practice.test.ts`: test AC-06
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: `handlePracticeWeak` chỉ gọi store

## Interface chạm tới
- `generateWeakKeyWords(weakKeys, count, level, rand): string[]`
- `createWeakPracticeState(weakKeys, level, wordCount, rand): GameState`; số từ là số lớn hơn giữa `wordCount` và số phím yếu hợp lệ.
- Store: `startWeakPractice(weakKeys, level, wordCount)`

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/game-engine exec vitest run weak-practice`: xanh hết.
- `pnpm --filter @typing-adventure/web exec vitest run game-store`: xanh hết.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: không lỗi.

## Lịch sử
- v1 2026-12-24 23:39: bản đầu. Plan của PTL bị cắt giữa mục "Cách làm" ở đoạn `createWeakPracticeState`; phần thiếu suy từ AC-02, AC-03, AC-06 và AC-07.
