# Plan: Bài học không lấy từ của gói, đổi mức độ giữ nguyên bài

Trạng thái: approved
Lesson/PR: phiếu Hub, chi tiết ở `20261225-dang-chon-goi-tu-thi-che-do-ba.md`

## Mục tiêu
- Chế độ bài học luôn ra đề của đúng bài, kể cả khi đang chọn gói từ; classic, timeAttack, challenge vẫn dùng gói.
- Đổi mức độ (menu hoặc nút thử mức cao hơn) giữ nguyên bài và thời lượng đang chơi.
- Menu ẩn ô gói từ trong bài học nhưng không bỏ gói đã chọn.

## File thay đổi
- `docs/plans/20261225-bai-hoc-khong-lay-goi-tu.md`: plan này
- `docs/plans/20261225-dang-chon-goi-tu-thi-che-do-ba.md`: plan chi tiết của PTL
- `typing-adventure/packages/game-engine/src/__tests__/engine-setup.test.ts`: AC-01, AC-02
- `typing-adventure/packages/game-engine/src/__tests__/lesson-passages.test.ts`: test cũ cũng khoá hành vi bài học lấy từ của gói
- `typing-adventure/packages/game-engine/src/engine.ts`: xét `lesson` trước `customWords`
- `typing-adventure/apps/web/src/stores/__tests__/game-store-lesson-pack.test.ts`: AC-03, AC-04
- `typing-adventure/apps/web/src/stores/game-store.ts`: action `changeLevel`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: hai handler đổi mức gọi `changeLevel`
- `typing-adventure/apps/web/src/components/layout/__tests__/WordPackField.test.tsx`: AC-06
- `typing-adventure/apps/web/src/components/layout/WordPackField.tsx`: ô chọn gói từ tách khỏi SideNav
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`: dùng `WordPackField`
- `typing-adventure/apps/web/e2e/lesson-word-pack.spec.ts`: AC-05

## Interface chạm tới
- `useGameStore().changeLevel(level, wordCount, customWords?)`
- `WordPackField({ gameMode, wordPacks, selectedWordPackId, lang, onSelect })`
- `createInitialState` giữ nguyên chữ ký, đổi thứ tự ưu tiên nguồn đề

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/game-engine exec vitest run engine-setup`: pass
- `pnpm --filter @typing-adventure/web exec vitest run game-store-lesson-pack WordPackField`: pass
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: 0 error
- `pnpm --filter @typing-adventure/web test:e2e lesson-word-pack.spec.ts kr-sidenav.spec.ts`: pass

## Lịch sử
- v1 2026-12-25 01:10: bản đầu.
- v2 2026-12-25 01:20: thêm `lesson-passages.test.ts`, vì test 'other lessons and modes still use the word pack' khoá hành vi sai ở phần bài học; phần classic giữ nguyên, thêm challenge.
